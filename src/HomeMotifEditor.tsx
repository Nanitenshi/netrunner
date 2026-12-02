import {useState} from 'react';
import type {CardDefinition} from '../shared/cards';
import {catalogue, isCommander} from '../shared/catalogue';
import ArtworkPicker from './ArtworkPicker';

export const resolveMotifs = (defaults: CardDefinition[], selected: string[]) =>
  defaults.map((fallback, slot) => defaults.find(card => card.id === selected[slot]) ?? catalogue.find(card => card.id === selected[slot] && isCommander(card)) ?? fallback);

export default function HomeMotifEditor({legends, active, onChange, onReset}: {
  legends: CardDefinition[];
  active: CardDefinition;
  onChange: (slot: number, id: string) => void;
  onReset: () => void;
}) {
  const [query, setQuery] = useState('');
  const choices = catalogue.filter(card => isCommander(card) && card.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 100);
  return <div className="web-home-motif-editor" id="web-home-motifs">
    <label>Commander suchen<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Name eingeben" /></label>
    <div>{legends.map((card, slot) => <label key={slot}>Motiv {slot + 1}
      <select value={card.id} onChange={event => onChange(slot, event.target.value)}>
        <option value={card.id}>{card.name}</option>
        {choices.filter(choice => choice.id !== card.id).map(choice => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
      </select>
    </label>)}</div>
    <ArtworkPicker card={active} />
    <button type="button" className="web-home-text-button" onClick={onReset}>Standardmotive wiederherstellen</button>
  </div>;
}
