import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function ScoreTrendChart({ data }) {
  const formattedData = data.map(item => ({
    ...item,
    date: new Date(item.created_at).toLocaleDateString(),
  }));

  return (
    <div className="card" style={{ padding: '20px', height: '300px' }}>
      <h3>SEO Score Trend</h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={formattedData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" />
          <YAxis domain={[0, 100]} />
          <Tooltip />
          <Line type="monotone" dataKey="overall_score" stroke="#8884d8" activeDot={{ r: 8 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
