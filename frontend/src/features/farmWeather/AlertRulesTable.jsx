import styles from './FarmWeather.module.css';

// Mirrors backend/src/farm-weather/alert-levels.ts; change both together.
const RULES = [
  ['Rain in a day', '35.5 to under 64.5 mm', '64.5 to under 115.6 mm', '115.6 mm or more'],
  ['Wind gusts', '40 to under 50 km/h', '50 to under 62 km/h', '62 km/h or more'],
  ['Highest temperature', '38 to under 40°C', '40 to under 45°C', '45°C or more'],
  ['Lowest temperature', 'above 4, up to 7°C', 'above 2, up to 4°C', '2°C or less'],
  ['Cyclone distance', 'over 800, up to 1000 km', 'over 500, up to 800 km', '500 km or less'],
  ['Thunderstorm', 'Not used', 'Thunderstorm', 'Thunderstorm with hail'],
  ['Official alert', 'Minor', 'Moderate, or not rated', 'Severe or Extreme'],
];

export default function AlertRulesTable() {
  return (
    <details className={styles.panel}>
      <summary>How alerts are categorised</summary>
      <div className={styles.tableWrap}>
        <table className={styles.rules}>
          <thead>
            <tr><th>What is measured</th><th>Low</th><th>Medium</th><th>High</th></tr>
          </thead>
          <tbody>
            {RULES.map(([name, ...limits]) => (
              <tr key={name}>
                <th>{name}</th>
                {limits.map((limit, index) => <td key={index}>{limit}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
