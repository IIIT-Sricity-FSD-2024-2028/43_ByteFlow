import './RecommendationsList.css';

function RecommendationItem({ rec }) {
  return (
    <div className="recommendation-item">
      <div className="rec-icon">💡</div>
      <div className="rec-content">
        <span className="rec-title">{rec.title}</span>
        <p className="rec-desc">{rec.desc}</p>
        <span className="rec-source">Source: {rec.source}</span>
      </div>
    </div>
  );
}

export default function RecommendationsList({ recommendations = [] }) {
  if (recommendations.length === 0) {
    return (
      <div className="no-data-msg">No recommendations available yet.</div>
    );
  }

  return (
    <div className="recommendations-list">
      {recommendations.slice(0, 4).map((rec, index) => (
        <RecommendationItem key={index} rec={rec} />
      ))}
    </div>
  );
}