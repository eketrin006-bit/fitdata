#!/usr/bin/env python3
"""
Подготовка данных для веб-сервиса мониторинга показателей тренировок.

Набор: Gym Members Exercise Dataset (valakhorasani, Kaggle).
Вход:  data/raw/gym_members_exercise_tracking.csv
Выход: data/records.json, data/groups.json, data/summary.json

Запуск из корня проекта:
    pip install pandas numpy
    python scripts/prepare_data.py

Профиль тренировки = тип тренировки x уровень опыта (4 x 3 = 12 профилей).
В каталог попадают только профили, где не менее MIN_RECORDS записей.
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "gym_members_exercise_tracking.csv"
OUT = ROOT / "data"

MIN_RECORDS = 30

# --- Справочники подписей (для сайта на русском) ---------------------------
TYPE_LABELS = {
    "Cardio": "Кардио",
    "HIIT": "HIIT (интервальная)",
    "Strength": "Силовая",
    "Yoga": "Йога",
}
TYPE_SLUGS = {"Cardio": "cardio", "HIIT": "hiit", "Strength": "strength", "Yoga": "yoga"}
LEVEL_LABELS = {1: "Начинающий", 2: "Средний", 3: "Продвинутый"}

# Исходное имя столбца -> короткое имя в JSON (единицы измерения в README и на сайте)
RENAME = {
    "Age": "age",
    "Gender": "gender",
    "Weight (kg)": "weight_kg",
    "Height (m)": "height_m",
    "Max_BPM": "max_bpm",
    "Avg_BPM": "avg_bpm",
    "Resting_BPM": "resting_bpm",
    "Session_Duration (hours)": "duration_h",
    "Calories_Burned": "calories_kcal",
    "Workout_Type": "type",
    "Fat_Percentage": "fat_pct",
    "Water_Intake (liters)": "water_l",
    "Workout_Frequency (days/week)": "freq_days_week",
    "Experience_Level": "level",
    "BMI": "bmi",
}

# Показатели, по которым считаются агрегаты профилей
GROUP_METRICS = ["duration_h", "avg_bpm", "calories_kcal"]

AGE_BINS = [17, 29, 39, 49, 59]
AGE_LABELS = ["18-29", "30-39", "40-49", "50-59"]


def r(x, nd=2):
    """Округление с защитой от numpy-типов (для JSON)."""
    return None if pd.isna(x) else round(float(x), nd)


def describe(series: pd.Series) -> dict:
    """Медиана и квартили (линейная интерполяция), min, max, среднее."""
    q1, med, q3 = series.quantile([0.25, 0.5, 0.75])
    return {
        "min": r(series.min()),
        "q1": r(q1),
        "median": r(med),
        "q3": r(q3),
        "max": r(series.max()),
        "mean": r(series.mean()),
    }


def save_json(obj, name: str) -> None:
    path = OUT / name
    # separators без пробелов - файл меньше; ensure_ascii=False - читаемая кириллица
    path.write_text(
        json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    print(f"  {name}: {path.stat().st_size / 1024:.1f} КБ")


def main() -> None:
    # ---------------- Шаг 1. Загрузка и первичная проверка ----------------
    df = pd.read_csv(RAW).rename(columns=RENAME)
    print(f"Шаг 1. Загружено: {len(df)} строк, {df.shape[1]} столбцов")
    print(f"        пропусков: {int(df.isna().sum().sum())}, "
          f"полных дубликатов: {int(df.duplicated().sum())}")

    # ---------------- Шаг 2. Очистка и проверка значений ------------------
    df = df.drop_duplicates().dropna()
    df["gender"] = df["gender"].str.strip().str.lower()          # male / female
    df["type"] = df["type"].str.strip()
    assert set(df["type"]) == set(TYPE_LABELS), "Неожиданные типы тренировок"
    assert set(df["level"]) == {1, 2, 3}, "Неожиданные уровни опыта"

    # Контроль: ИМТ в наборе совпадает с вес / рост^2
    bmi_diff = (df["weight_kg"] / df["height_m"] ** 2 - df["bmi"]).abs().max()
    print(f"Шаг 2. Максимальное расхождение ИМТ с формулой: {bmi_diff:.3f}")

    # ---------------- Шаг 3. Выбросы (правило 1,5 IQR) --------------------
    print("Шаг 3. Выбросы по правилу 1,5 IQR (записи НЕ удаляются):")
    for col in ["calories_kcal", "duration_h", "avg_bpm", "weight_kg", "bmi"]:
        q1, q3 = df[col].quantile([0.25, 0.75])
        iqr = q3 - q1
        n = int(((df[col] < q1 - 1.5 * iqr) | (df[col] > q3 + 1.5 * iqr)).sum())
        print(f"        {col}: {n}")
    print(f"        ИМТ < 15: {int((df['bmi'] < 15).sum())}, "
          f"ИМТ > 40: {int((df['bmi'] > 40).sum())}")

    # Возрастные группы
    df["age_group"] = pd.cut(df["age"], bins=AGE_BINS, labels=AGE_LABELS).astype(str)

    # ---------------- Шаг 4. records.json ---------------------------------
    # Без идентификаторов: только то, что есть в наборе.
    rec_cols = ["age", "age_group", "gender", "type", "level",
                "duration_h", "avg_bpm", "calories_kcal"]
    records = df[rec_cols].to_dict(orient="records")
    print("Шаг 4. Запись файлов:")
    save_json(records, "records.json")

    # ---------------- Шаг 5. groups.json (профили) ------------------------
    overall = {m: describe(df[m]) for m in GROUP_METRICS}
    groups, hidden = [], []
    for (t, lvl), part in df.groupby(["type", "level"]):
        item = {
            "id": f"{TYPE_SLUGS[t]}-{lvl}",
            "type": t,
            "type_label": TYPE_LABELS[t],
            "level": int(lvl),
            "level_label": LEVEL_LABELS[int(lvl)],
            "name": f"{TYPE_LABELS[t]}, {LEVEL_LABELS[int(lvl)].lower()} уровень",
            "n": int(len(part)),
            "metrics": {m: describe(part[m]) for m in GROUP_METRICS},
        }
        if len(part) >= MIN_RECORDS:
            groups.append(item)
        else:
            hidden.append({"id": item["id"], "name": item["name"], "n": item["n"]})

    groups.sort(key=lambda g: (g["type"], g["level"]))
    groups_json = {
        "min_records": MIN_RECORDS,
        "total_profiles": len(groups) + len(hidden),
        "hidden": hidden,           # пусто, если все профили прошли порог
        "overall": overall,         # для подписей «на N % выше медианы по набору»
        "groups": groups,
    }
    save_json(groups_json, "groups.json")

    # ---------------- Шаг 6. summary.json ---------------------------------
    by_age_type = []
    for (ag, t), part in df.groupby(["age_group", "type"]):
        by_age_type.append({
            "age_group": ag, "type": t, "type_label": TYPE_LABELS[t],
            "n": int(len(part)),
            "avg_bpm_median": r(part["avg_bpm"].median()),
            "avg_bpm_mean": r(part["avg_bpm"].mean()),
        })

    def by(col):
        return {
            str(k): {
                "n": int(len(p)),
                **{m: r(p[m].median()) for m in GROUP_METRICS},
            }
            for k, p in df.groupby(col)
        }

    summary = {
        "records_total": int(len(df)),
        "age_range": [int(df["age"].min()), int(df["age"].max())],
        "overall": overall,
        "other_medians": {
            "max_bpm": r(df["max_bpm"].median()),
            "resting_bpm": r(df["resting_bpm"].median()),
            "bmi": r(df["bmi"].median()),
            "weight_kg": r(df["weight_kg"].median()),
            "height_m": r(df["height_m"].median()),
        },
        "counts": {
            "type": {k: int(v) for k, v in df["type"].value_counts().items()},
            "level": {str(k): int(v) for k, v in df["level"].value_counts().sort_index().items()},
            "gender": {k: int(v) for k, v in df["gender"].value_counts().items()},
            "age_group": {k: int(v) for k, v in df["age_group"].value_counts().sort_index().items()},
        },
        "by_gender": by("gender"),
        "by_age_group": by("age_group"),
        "by_type": by("type"),
        "avg_bpm_by_age_and_type": by_age_type,
        "correlations": {
            "duration_vs_calories": r(df["duration_h"].corr(df["calories_kcal"])),
            "avg_bpm_vs_age": r(df["avg_bpm"].corr(df["age"])),
            "avg_bpm_vs_calories": r(df["avg_bpm"].corr(df["calories_kcal"])),
        },
        # Допустимые диапазоны для проверки формы «Сравнить свою тренировку»
        "form_limits": {
            "duration_h": [df["duration_h"].min(), df["duration_h"].max()],
            "avg_bpm": [int(df["avg_bpm"].min()), int(df["avg_bpm"].max())],
            "calories_kcal": [int(df["calories_kcal"].min()), int(df["calories_kcal"].max())],
        },
        "type_labels": TYPE_LABELS,
        "level_labels": {str(k): v for k, v in LEVEL_LABELS.items()},
    }
    save_json(summary, "summary.json")

    print(f"Готово. Профилей в каталоге: {len(groups)} из {len(groups) + len(hidden)}, "
          f"скрыто: {len(hidden)}")


if __name__ == "__main__":
    main()
