import type { BankingInfoCardData } from '../../types/conversation';
import './BankingInfoCard.css';

export interface BankingInfoCardProps {
  card: BankingInfoCardData;
}

export function BankingInfoCard({ card }: BankingInfoCardProps) {
  return (
    <article className="banking-card">
      <div className="banking-card__header">
        {card.category ? (
          <span className="banking-card__category">{card.category}</span>
        ) : null}
        <h4 className="banking-card__title">{card.title}</h4>
        <p className="banking-card__summary">{card.summary}</p>
      </div>

      {card.highlights && card.highlights.length > 0 ? (
        <dl className="banking-card__highlights">
          {card.highlights.map((item) => (
            <div key={item.label} className="banking-card__row">
              <dt className="banking-card__label">{item.label}</dt>
              <dd className="banking-card__value">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </article>
  );
}
