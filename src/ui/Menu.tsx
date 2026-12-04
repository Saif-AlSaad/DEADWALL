import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft, ChevronRight, CircleHelp, Coins, Infinity as InfinityIcon, Lock, Maximize, Play, ShoppingCart, Skull, Star, Swords, Trash2,
  Volume2, VolumeX,
} from 'lucide-react';
import { BASTION_TIERS, CAMPAIGN_LEVELS, ZOMBIES, bastionTier, clamp, newProfile } from '../game/data';
import { Game } from '../game/engine';
import { Renderer } from '../game/render';
import { bossFor, isBossLevel, newTypeAt, typesAt } from '../game/waves';
import type { SaveData } from '../game/save';
import { sound } from '../game/audio';
import { ZombiePortrait } from './icons';
import { Shop } from './Shop';
import { toggleFullscreen } from './GameScreen';
import { useViewport, type Viewport } from './useViewport';

/** A live, self-playing battle behind the menus. */
function AttractBackground({ vp }: { vp: Viewport }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const ch = Math.max(vp.vh, (vp.vw * 9) / 16);
  const cw = (ch * 16) / 9;

  useEffect(() => {
    const prof = newProfile(0);
    prof.weapons.smg = 1;
    prof.loadout = ['pistol', 'smg'];
    prof.equipped = 'smg';
    prof.defenses.gun = 2;
    prof.defenses.tesla = 2;
    prof.defenses.wire = 2;
    prof.base.wall = 3;
    const game = new Game(prof, 'attract', 1);
    const renderer = new Renderer(ref.current!);
    rendererRef.current = renderer;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      game.update(dt);
      renderer.draw(game, { cursor: false, attract: true });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    rendererRef.current?.resize(Math.min(cw, 1600), Math.min(ch, 900));
  }, [cw, ch]);

  return <canvas ref={ref} className="absolute left-0 top-1/2 -translate-y-1/2" style={{ width: cw, height: ch }} aria-hidden="true" />;
}

function MenuButton({ icon, title, sub, primary, onClick }: { icon: ReactNode; title: string; sub: string; primary?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`group flex w-full items-center gap-[0.8rem] rounded-xl border-2 px-[0.9rem] py-[0.7rem] text-left transition-[transform,background-color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:translate-y-[2px] ${
        primary
          ? 'border-toxic bg-toxic text-[#14210a] shadow-[0_0.25rem_0_#5c8520] hover:brightness-110'
          : 'border-white/15 bg-black/60 text-bone backdrop-blur-sm hover:border-white/50 hover:bg-black/75'
      }`}
    >
      <span className={`flex h-[2.6rem] w-[2.6rem] shrink-0 items-center justify-center rounded-lg ${primary ? 'bg-black/15' : 'bg-white/8 text-toxic'}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[1.3rem] leading-none tracking-wide">{title}</span>
        <span className={`mt-[0.3rem] block truncate text-[0.82rem] leading-none ${primary ? 'text-[#14210a]/75' : 'text-bone/60'}`}>{sub}</span>
      </span>
      <ChevronRight className="h-[1.3rem] w-[1.3rem] shrink-0 opacity-60 transition-transform group-hover:translate-x-[0.2rem]" />
    </button>
  );
}

const CONTROLS: [string, string][] = [
  ['Aim', 'Move the mouse / touch the field'],
  ['Fire', 'Hold left click / hold your finger'],
  ['Reload', 'R or right click'],
  ['Switch weapon', '1 – 3 or mouse wheel'],
  ['Grenade · Airstrike', 'Q · E'],
  ['Cryo bomb · Repair kit', 'F · H'],
  ['Armory', 'B (pauses the battle)'],
  ['Pause', 'P or Esc'],
];
const TIPS = [
  'Aim for the head: headshots deal up to 2.5× damage.',
  'Every kill pays coins. Spend them in the Armory on guns, turrets, traps and wall upgrades.',
  'Pop Bloaters while they are inside the pack. Their blast hurts other zombies.',
  'Riot Zombies and Juggernauts shrug off bullets. Use explosives, plasma, tesla or laser.',
  'You carry 3 guns into battle. Swap your loadout in the Armory to counter each wave.',
  'Lose a level? You keep the coins. Upgrade and go again.',
  'Finish with more wall health for more stars.',
];

interface MenuProps {
  save: SaveData;
  view: 'main' | 'levels';
  setView: (v: 'main' | 'levels') => void;
  onCampaign: (level: number) => void;
  onEndless: () => void;
  onPersist: () => void;
  onMute: () => void;
  onReset: () => void;
}

export function MenuScreen({ save, view, setView, onCampaign, onEndless, onPersist, onMute, onReset }: MenuProps) {
  const vp = useViewport();
  const [armory, setArmory] = useState(false);
  const [help, setHelp] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const current = Math.min(save.unlocked, CAMPAIGN_LEVELS);
  const totalStars = save.stars.reduce((a, b) => a + (b ?? 0), 0);
  const [sel, setSel] = useState(current);
  const [tierSel, setTierSel] = useState(bastionTier(current));
  const tiers = BASTION_TIERS.map((name, i) => ({ name, from: i * 10 + 1, to: i * 10 + 10 }));
  // the era shown in the panel always follows the selected level
  const tier = tiers[bastionTier(sel)];
  const stars = save.stars[sel - 1] ?? 0;
  const click = (fn: () => void) => () => {
    sound.unlock();
    sound.play('click');
    fn();
  };

  const boss = isBossLevel(sel) ? ZOMBIES[bossFor(sel)] : null;
  const fresh = newTypeAt(sel);
  const roster = typesAt(sel);
  const featured = boss ?? fresh ?? roster[roster.length - 1];
  const reward = (60 + 30 * sel) * (boss ? 2 : 1);

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink">
      <AttractBackground vp={vp} />
      <div className={`absolute inset-0 ${vp.portrait ? 'bg-gradient-to-b from-black/35 via-black/60 to-black/90' : 'bg-gradient-to-r from-black/10 via-black/55 to-black/95'}`} />

      {view === 'main' && (
        <div className={`thin-scroll relative z-10 flex h-full w-full overflow-y-auto p-[1.2rem] ${vp.portrait ? 'justify-center' : 'justify-end pr-[6vw]'}`}>
          <main className="my-auto flex w-full max-w-[25rem] flex-col gap-[0.65rem]">
            <header className="mb-[0.5rem]">
              <p className="text-[0.85rem] font-bold uppercase tracking-[0.35em] text-gold">Zombie siege defense</p>
              <h1 className="mt-[0.4rem] font-display text-[4.6rem] leading-[0.86] tracking-wide drop-shadow-[0_0.25rem_0_rgba(0,0,0,0.7)]">
                DEAD
                <br />
                <span className="text-toxic">WALL</span>
              </h1>
              <p className="mt-[0.7rem] max-w-[22rem] text-[0.95rem] leading-snug text-bone/75">The dead are at the gate. Hold the wall, loot the fallen, and arm up before the next horde.</p>
            </header>

            <MenuButton primary icon={<Swords className="h-[1.4rem] w-[1.4rem]" />} title="CAMPAIGN" sub={`Level ${current} of ${CAMPAIGN_LEVELS} · ${totalStars} stars · boss every 5 levels`} onClick={click(() => setView('levels'))} />
            <MenuButton icon={<InfinityIcon className="h-[1.4rem] w-[1.4rem]" />} title="ENDLESS" sub={save.endlessBest > 0 ? `Best run: ${save.endlessBest} waves survived` : 'Fresh start. How long can you last?'} onClick={click(onEndless)} />
            <MenuButton icon={<ShoppingCart className="h-[1.4rem] w-[1.4rem]" />} title="ARMORY" sub={`${save.profile.coins.toLocaleString()} coins to spend`} onClick={click(() => setArmory(true))} />
            <MenuButton icon={<CircleHelp className="h-[1.4rem] w-[1.4rem]" />} title="HOW TO PLAY" sub="Controls and survival tips" onClick={click(() => setHelp(true))} />

            <footer className="mt-[0.4rem] flex flex-wrap items-center gap-[0.5rem] text-[0.82rem]">
              <button className="btn btn-ghost px-[0.7rem] py-[0.45rem] text-[0.78rem]" onClick={onMute}>
                {save.muted ? <VolumeX className="h-[1rem] w-[1rem]" /> : <Volume2 className="h-[1rem] w-[1rem]" />}
                {save.muted ? 'Sound off' : 'Sound on'}
              </button>
              <button className="btn btn-ghost px-[0.7rem] py-[0.45rem] text-[0.78rem]" onClick={toggleFullscreen}>
                <Maximize className="h-[1rem] w-[1rem]" />
                Fullscreen
              </button>
              {confirmReset ? (
                <span className="flex items-center gap-[0.4rem]">
                  <button
                    className="btn btn-danger px-[0.7rem] py-[0.45rem] text-[0.78rem]"
                    onClick={() => {
                      onReset();
                      setSel(1);
                      setConfirmReset(false);
                    }}
                  >
                    Erase everything
                  </button>
                  <button className="btn btn-ghost px-[0.7rem] py-[0.45rem] text-[0.78rem]" onClick={() => setConfirmReset(false)}>
                    Keep
                  </button>
                </span>
              ) : (
                <button className="btn btn-ghost px-[0.7rem] py-[0.45rem] text-[0.78rem]" onClick={() => setConfirmReset(true)}>
                  <Trash2 className="h-[1rem] w-[1rem]" />
                  Reset progress
                </button>
              )}
            </footer>
          </main>
        </div>
      )}

      {view === 'levels' && (
        <div className="relative z-10 flex h-full w-full items-center justify-center p-[0.7rem] sm:p-[1.2rem]">
          <div className="panel pop-in flex max-h-full w-full max-w-[72rem] flex-col">
            <header className="flex flex-wrap items-center gap-[0.7rem] border-b border-edge px-[1rem] py-[0.7rem]">
              <button className="btn btn-ghost px-[0.7rem] py-[0.5rem] text-[0.85rem]" onClick={click(() => setView('main'))}>
                <ArrowLeft className="h-[1rem] w-[1rem]" />
                Menu
              </button>
              <h2 className="font-display text-[1.6rem] leading-none tracking-wide">CAMPAIGN</h2>
              <div className="ml-auto flex items-center gap-[0.5rem]">
                <span className="flex items-center gap-[0.3rem] text-[0.95rem] font-bold text-gold">
                  <Star className="h-[1rem] w-[1rem] fill-gold" />
                  {totalStars} / {CAMPAIGN_LEVELS * 3}
                </span>
                <button className="btn btn-gold px-[0.8rem] py-[0.5rem] text-[0.85rem]" onClick={click(() => setArmory(true))}>
                  <Coins className="h-[1rem] w-[1rem]" />
                  {save.profile.coins.toLocaleString()} · Armory
                </button>
              </div>
            </header>

            <div className={`thin-scroll flex gap-[1rem] overflow-y-auto p-[1rem] ${vp.portrait ? 'flex-col' : 'flex-row'}`}>
              <div className="flex min-w-0 flex-1 flex-col gap-[0.7rem]">
                <div className="flex flex-wrap gap-[0.35rem]" role="tablist" aria-label="Bastion eras">
                  {tiers.map((t, i) => (
                    <button
                      key={t.name}
                      role="tab"
                      aria-selected={tierSel === i}
                      onClick={() => {
                        setTierSel(i);
                        setSel(clamp(current, t.from, t.to));
                        sound.play('click');
                      }}
                      className={`flex items-center gap-[0.4rem] rounded-md border px-[0.6rem] py-[0.4rem] text-[0.78rem] font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                        tierSel === i ? 'border-toxic bg-toxic/15 text-toxic' : 'border-white/10 bg-black/30 text-bone/60 hover:text-bone'
                      }`}
                    >
                      <span className="text-[0.95rem]">{i + 1}</span>
                      <span className="hidden sm:inline">{t.name}</span>
                      <span className="sm:hidden">{t.from}–{t.to}</span>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-5 content-start gap-[0.5rem]">
                  {Array.from({ length: 10 }, (_, i) => {
                    const n = tier.from + i;
                    const isBoss = isBossLevel(n);
                    const lvStars = save.stars[n - 1] ?? 0;
                    const lvLocked = n > save.unlocked;
                    const active = sel === n;
                    return (
                      <button
                        key={n}
                        disabled={lvLocked}
                        onClick={() => { setSel(n); sound.play('click'); }}
                        onDoubleClick={() => !lvLocked && onCampaign(n)}
                        aria-pressed={active}
                        aria-label={`Level ${n}${isBoss ? ', boss level' : ''}${lvLocked ? ', locked' : `, ${lvStars} stars`}`}
                        className={`relative flex h-[4.6rem] flex-col items-center justify-center rounded-lg border-2 transition-[border-color,background-color,transform] duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                          lvLocked
                            ? 'cursor-not-allowed border-white/5 bg-black/30 text-bone/25'
                            : active
                              ? isBoss
                                ? 'border-blood bg-blood/25 text-bone'
                                : 'border-toxic bg-toxic/15 text-bone'
                              : isBoss
                                ? 'border-blood/40 bg-blood/10 text-bone hover:border-blood'
                                : 'border-white/12 bg-white/[0.04] text-bone hover:border-white/50'
                        }`}
                      >
                        {lvLocked ? (
                          <Lock className="h-[1.3rem] w-[1.3rem]" />
                        ) : (
                          <>
                            <span className="flex items-center gap-[0.25rem] font-display text-[1.5rem] leading-none">
                              {isBoss && <Skull className="h-[1.1rem] w-[1.1rem] text-blood" />}
                              {n}
                            </span>
                            <span className="mt-[0.35rem] flex gap-[0.1rem]">
                              {[1, 2, 3].map((sp) => (
                                <Star key={sp} className={`h-[0.8rem] w-[0.8rem] ${sp <= lvStars ? 'fill-gold text-gold' : 'text-white/20'}`} />
                              ))}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <aside className={`flex shrink-0 flex-col rounded-xl border border-edge bg-black/35 p-[1rem] ${vp.portrait ? 'w-full' : 'w-[23rem]'}`}>
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-[1.7rem] leading-none tracking-wide">LEVEL {sel}</h3>
                {boss && <span className="rounded bg-blood px-[0.5rem] py-[0.2rem] text-[0.72rem] font-bold uppercase tracking-widest text-white">Boss</span>}
              </div>
              <div className="mt-[0.5rem] flex items-center gap-[0.5rem] text-[0.72rem] font-bold uppercase tracking-[0.18em] text-toxic">
                <span className="flex h-[1.5rem] w-[1.5rem] items-center justify-center rounded bg-toxic/15">{tierSel + 1}</span>
                {tier.name}
              </div>
              <div className="mt-[0.8rem] flex gap-[0.8rem]">
                <ZombiePortrait key={featured.id} type={featured.id} className={`h-[7.5rem] w-[7.5rem] shrink-0 rounded-lg ${boss ? 'bg-blood/15 ring-1 ring-blood/40' : 'bg-white/5 ring-1 ring-white/10'}`} />
                <div className="min-w-0">
                  <div className={`text-[0.72rem] font-bold uppercase tracking-[0.2em] ${boss ? 'text-blood' : fresh ? 'text-toxic' : 'text-bone/50'}`}>
                    {boss ? 'Boss fight' : fresh ? 'New threat' : 'Latest threat'}
                  </div>
                  <div className="mt-[0.2rem] text-[1.2rem] font-bold leading-tight">{featured.name}</div>
                  <p className="mt-[0.3rem] text-[0.85rem] leading-snug text-bone/70">{featured.desc}</p>
                </div>
              </div>
              <div className="mt-[0.9rem] text-[0.72rem] font-bold uppercase tracking-[0.2em] text-bone/50">In the horde</div>
              <div className="mt-[0.4rem] flex flex-wrap gap-[0.3rem]">
                {roster.map((z) => (
                  <span key={z.id} className={`rounded px-[0.45rem] py-[0.2rem] text-[0.75rem] font-semibold ${z.id === fresh?.id ? 'bg-toxic/20 text-toxic' : 'bg-white/8 text-bone/80'}`}>
                    {z.name}
                  </span>
                ))}
              </div>
              <dl className="mt-[0.9rem] grid grid-cols-3 gap-[0.4rem] text-[0.85rem]">
                <div className="rounded-md bg-black/40 px-[0.6rem] py-[0.4rem]">
                  <dt className="text-bone/50">Hordes</dt>
                  <dd className="font-bold">{Math.min(3 + Math.floor(sel / 5), 7)}</dd>
                </div>
                <div className="rounded-md bg-black/40 px-[0.6rem] py-[0.4rem]">
                  <dt className="text-bone/50">Stars</dt>
                  <dd className="font-bold text-gold">{stars} / 3</dd>
                </div>
                <div className="rounded-md bg-black/40 px-[0.6rem] py-[0.4rem]">
                  <dt className="text-bone/50">Bonus</dt>
                  <dd className="font-bold text-gold">+{reward}</dd>
                </div>
              </dl>
              <button className="btn btn-primary mt-[1rem] py-[0.8rem] text-[1.1rem]" onClick={() => onCampaign(sel)}>
                <Play className="h-[1.2rem] w-[1.2rem]" />
                Defend
              </button>
            </aside>
          </div>
        </div>
        </div>
      )}

      {help && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/75 p-[1rem] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="How to play">
          <div className="panel pop-in my-auto w-full max-w-[46rem] p-[1.3rem]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[1.8rem] leading-none tracking-wide">HOW TO PLAY</h2>
              <button className="btn btn-primary px-[0.9rem] py-[0.5rem] text-[0.85rem]" onClick={click(() => setHelp(false))} autoFocus>
                Got it
              </button>
            </div>
            <div className={`mt-[1rem] grid gap-[1.2rem] ${vp.portrait ? '' : 'grid-cols-2'}`}>
              <section>
                <h3 className="text-[0.78rem] font-bold uppercase tracking-[0.2em] text-toxic">Controls</h3>
                <dl className="mt-[0.5rem] space-y-[0.3rem] text-[0.9rem]">
                  {CONTROLS.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-[0.8rem] rounded-md bg-black/35 px-[0.6rem] py-[0.35rem]">
                      <dt className="font-semibold">{k}</dt>
                      <dd className="text-right text-bone/65">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section>
                <h3 className="text-[0.78rem] font-bold uppercase tracking-[0.2em] text-toxic">Survival tips</h3>
                <ul className="mt-[0.5rem] space-y-[0.45rem] text-[0.9rem] leading-snug text-bone/80">
                  {TIPS.map((t) => (
                    <li key={t} className="flex gap-[0.5rem]">
                      <span className="mt-[0.45rem] h-[0.35rem] w-[0.35rem] shrink-0 rounded-full bg-gold" />
                      {t}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      )}

      {armory && <Shop profile={save.profile} closeLabel="Done" onChange={onPersist} onClose={click(() => setArmory(false))} />}
    </div>
  );
}
