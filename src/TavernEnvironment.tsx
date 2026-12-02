import './tavern.css';

/** Decorative layers sit behind cards and never receive clicks. */
export default function TavernEnvironment({animated, table = false}: {animated: boolean; table?: boolean}) {
  return <div className={`tavern-environment ${animated ? 'tavern-animated' : ''} ${table ? 'tavern-table' : ''}`} aria-hidden="true">
    <div className="tavern-room" />
    <div className="tavern-shade" />
  </div>;
}
