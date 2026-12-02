import {lazy, Suspense, useEffect, useState, type CSSProperties} from 'react';
import {ArrowRight, ChevronRight, Compass, Diamond, Layers, Settings2, Swords, UserRound, Volume2} from 'lucide-react';
import type {CardDefinition} from '../shared/cards';
import type {Settings} from './settings';
import {cardArt, cardImage} from './artworks';
import defaultMotifs from './home-motifs.json';

type Destination = 'lobby' | 'arena' | 'decks' | 'account' | 'settings';
const defaults = defaultMotifs as CardDefinition[];
const loadMotifEditor = () => import('./HomeMotifEditor');
const MotifEditor = lazy(loadMotifEditor);

export default function HomeGate({settings, setSettings, playing, serverReady, roomCode, playerCount, onNavigate, onDiscord}: {
  settings: Settings;
  setSettings: (value: Settings) => void;
  playing: boolean;
  serverReady: boolean;
  roomCode?: string;
  playerCount?: number;
  onNavigate: (to: Destination) => void;
  onDiscord: () => void;
}) {
  const [custom, setCustom] = useState<{ids: string[]; legends: CardDefinition[]} | null>(null);
  const [motifsOpen, setMotifsOpen] = useState(false);
  const [legend, setLegend] = useState(0);
  const ids = settings.menuCommanders;
  const legends = custom && custom.ids === ids ? custom.legends : defaults;
  const chosen = legends[legend];
  useEffect(() => {
    if (!ids?.length || ids.every((id, i) => defaults[i]?.id === id)) return;
    let current = true;
    void loadMotifEditor().then(({resolveMotifs}) => {
      if (current) setCustom({ids, legends: resolveMotifs(defaults, ids)});
    }).catch(() => { /* Keep the default art if the catalogue cannot be loaded. */ });
    return () => {current = false;};
  }, [ids]);

  const shortcuts = [
    {label: 'Deckersteller', detail: 'Decks bauen, importieren und verwalten', Icon: Layers, action: () => onNavigate('decks')},
    ...(playing ? [{label: 'Spielraum', detail: 'Raumcode und Mitspieler', Icon: Swords, action: () => onNavigate('lobby')}] : []),
    {label: 'Konto', detail: 'Gastprofil oder Discord', Icon: UserRound, action: () => onNavigate('account')},
    {label: 'Einstellungen', detail: 'Karten, Kamera und Farben', Icon: Settings2, action: () => onNavigate('settings')},
    {label: 'Sprachkanal', detail: 'Discord öffnen oder einrichten', Icon: Volume2, action: onDiscord},
  ];

  return <section className="home-gate web-home" aria-label="BATUSMTG Hauptmenü">
    <div className="web-home-hero">
      <div className="web-home-copy">
        <p className="web-home-eyebrow"><Diamond size={15} aria-hidden="true" /> COMMANDER · 2–4 SPIELER</p>
        <h1>Dein Tisch.<br /><span>Dein Commander.</span></h1>
        <p className="web-home-summary">Spiele Commander mit deinen Freunden. Erstelle einen Tisch, teile den Raumcode und legt los. Direkt im Browser.</p>
        <div className="web-home-actions">
          <button type="button" className="web-home-primary" onClick={() => onNavigate(playing ? 'arena' : 'lobby')}><Swords size={20} aria-hidden="true" />{playing ? 'Partie fortsetzen' : 'Online spielen'}<ArrowRight size={19} aria-hidden="true" /></button>
          {!playing && <button type="button" className="web-home-secondary" onClick={() => onNavigate('arena')}><Compass size={18} aria-hidden="true" /> Testtisch öffnen</button>}
        </div>
        {playing ? <p className="web-home-status"><i /> Raum {roomCode} · {playerCount} Spieler</p> : serverReady && <p className="web-home-status"><i /> Spielserver erreichbar</p>}
      </div>
      <div className="web-home-showcase">
        <div className="web-home-art" style={{'--home-card-art': `url(${JSON.stringify(cardArt(chosen))})`} as CSSProperties}>
          <img className="web-home-card" src={cardImage(chosen)} alt="" width={161} height={225} decoding="async" />
          <div className="web-home-art-caption"><span>COMMANDER IM FOKUS</span><strong>{chosen.name}</strong></div>
        </div>
        <div className="web-home-motif-controls">
          <div className="web-home-motif-list" aria-label="Menümotiv wählen">{legends.map((card, index) => <button type="button" key={index} aria-label={`Menümotiv ${index + 1}: ${card.name}`} aria-pressed={index === legend} onClick={() => setLegend(index)}><img src={cardImage(card)} alt="" width={36} height={36} loading="lazy" /></button>)}</div>
          <button type="button" className="web-home-text-button" aria-expanded={motifsOpen} aria-controls={motifsOpen ? 'web-home-motifs' : undefined} onClick={() => setMotifsOpen(value => !value)}>Motive ändern</button>
        </div>
        {motifsOpen && <Suspense fallback={<p role="status">Commander werden geladen …</p>}><MotifEditor legends={legends} active={chosen} onChange={(slot, id) => setSettings({...settings, menuCommanders: legends.map((card, index) => index === slot ? id : card.id)})} onReset={() => setSettings({...settings, menuCommanders: undefined})} /></Suspense>}
      </div>
    </div>
    <nav className="web-home-shortcuts" aria-label="Weitere Bereiche">{shortcuts.map(({label, detail, Icon, action}) => <button type="button" key={label} onClick={action}><Icon size={20} aria-hidden="true" /><span><b>{label}</b><small>{detail}</small></span><ChevronRight size={16} aria-hidden="true" /></button>)}</nav>
  </section>;
}
