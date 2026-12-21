import React from 'react';
import { BADGE_COLORS } from '../ladder';
import { t } from '../i18n';

/**
 * 營地徽章：盾形底、山形；拿到後插紅旗，沒拿到時灰階。
 * @param {object} props
 * @param {string} props.rankId
 * @param {boolean} props.earned
 * @param {number} [props.size] 像素
 */
const RankBadge = ({ rankId, earned, size = 40 }) => {
  const [fill, edge] = BADGE_COLORS[rankId];
  const label = `${t(`rank_${rankId}`)} · ${earned ? t('badgeEarned') : t('badgeLocked')}`;
  return (
    <svg
      className={`cg-badge${earned ? ' earned' : ''}`}
      data-testid={`badge-${rankId}`}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      <path d="M20 2 L36 8 V20 C36 29 29 35 20 38 C11 35 4 29 4 20 V8 Z" fill={earned ? fill : '#2a3c48'} stroke={earned ? edge : '#46606f'} strokeWidth="2.5" />
      <path d="M8 30 L16 17 L20 22 L25 13 L33 30 Z" fill={earned ? edge : '#46606f'} opacity="0.9" />
      {earned && <path d="M25 13 V7 L30 9 L25 11" fill="#ff6b5b" stroke="#ff6b5b" strokeWidth="1" />}
    </svg>
  );
};

export default RankBadge;
