// Столбчатая версия графика «средний пульс по возрастным группам и типам тренировок».
(async () => {
  const canvas = document.getElementById("chart-bpm-bar");
  if (!canvas || typeof Chart === "undefined") return;

  const TYPES = ["Cardio", "HIIT", "Strength", "Yoga"];
  const COLORS = { Cardio: "#4FB0A5", HIIT: "#FF7A59", Strength: "#1D3D47", Yoga: "#7B5EA7" };

  try {
    const response = await fetch("data/summary.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const summary = await response.json();
    const ages = Object.keys(summary.by_age_group).sort();

    Chart.defaults.font.family = '"Open Sans", system-ui, sans-serif';
    Chart.defaults.font.size = 14;
    Chart.defaults.color = "#1D3D47";

    new Chart(canvas, {
      type: "bar",
      data: {
        labels: ages.map((a) => `${a} лет`),
        datasets: TYPES.map((t) => ({
          label: summary.type_labels[t],
          data: ages.map((a) => {
            const e = summary.avg_bpm_by_age_and_type.find((x) => x.age_group === a && x.type === t);
            return e ? e.avg_bpm_median : null; // пропуск = нет данных
          }),
          backgroundColor: COLORS[t],
          borderColor: "#1D3D47",
          borderWidth: 1,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: "Возрастная группа" } },
          y: { beginAtZero: true, title: { display: true, text: "Средний пульс (медиана), уд/мин" } },
        },
        plugins: {
          tooltip: {
            callbacks: {
              label: (c) => `${c.dataset.label}: ${c.parsed.y.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} уд/мин`,
            },
          },
        },
      },
    });
  } catch (error) {
    console.error(error);
  }
})();
