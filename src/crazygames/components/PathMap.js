import React from 'react';

const WIDTH = 300;
const HEIGHT = 112;

const nodePoint = (index, count) => {
  const x = 16 + ((WIDTH - 44) * index) / Math.max(1, count - 1);
  const rise = (HEIGHT - 52) * (index / Math.max(1, count - 1));
  const wobble = index % 2 === 0 ? 6 : -6;
  return [x, HEIGHT - 18 - rise + wobble];
};

/**
 * 登山路線進度圖：節點沿山坡往右上爬，終點插旗。
 * @param {object} props
 * @param {{state: string, stars: number}[]} props.nodes
 * @param {string} props.label 無障礙說明
 * @param {string} props.caption 圖下方文字
 * @param {string} props.testId
 */
const PathMap = ({ nodes, label, caption, testId }) => {
  const points = nodes.map((_, index) => nodePoint(index, nodes.length));
  const [endX, endY] = points[points.length - 1];
  const route = points.map(([x, y]) => `${x},${y}`).join(' ');
  return (
    <figure className="cg-pathmap" data-testid={testId}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
        <path className="cg-pathmap-ridge" d={`M0 ${HEIGHT} L70 58 L120 80 L190 30 L232 52 L${endX + 6} 6 L${WIDTH} 40 L${WIDTH} ${HEIGHT} Z`} />
        <path className="cg-pathmap-snow" d={`M${endX - 16} 26 L${endX + 6} 6 L${endX + 24} 22 L${endX + 12} 18 L${endX + 2} 24 Z`} />
        <polyline className="cg-pathmap-route" points={route} />
        {points.map(([x, y], index) => {
          const node = nodes[index];
          return (
            <g key={index} className={`cg-pathmap-node ${node.state}`} data-state={node.state}>
              <circle cx={x} cy={y} r={node.state === 'current' ? 8 : 6} />
              {node.stars === 3 && <circle cx={x} cy={y} r="2.4" className="cg-pathmap-gem" />}
            </g>
          );
        })}
        <path className="cg-pathmap-flag" d={`M${endX + 4} ${endY - 8} V${endY - 26} L${endX + 16} ${endY - 21} L${endX + 4} ${endY - 16}`} />
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
};

export default PathMap;
