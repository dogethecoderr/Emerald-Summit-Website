// "How the Summit works" (Dec 22, 2026): a three-step diagram for people new
// to the Summit. Choose a discipline, choose some tracks, make your own
// schedule, with an arrow from each to the next. The little pictures use the
// real disciplines and tracks in their own colors. The tracks step explains
// participating and spectating, except to experts and spectators, who have no
// such choice. Shown in the landing page's Disciplines section and at the top
// of Pick your tracks at sign-up.
// Its arrows, numbers and outline stay emerald whatever the discipline, a
// lighter emerald at night so they show on black.
// Three across on wide screens; on phones the steps stack, picture on the left.
import { Fragment, type ReactNode } from 'react';
import { Check, Eye, User } from '@/components/icons';
import { cn } from '@/lib/utils';
import { useTheme } from '../context/ThemeContext';
import { USER_DISCIPLINES } from '../models/disciplines';
import { HOW_IT_WORKS_TITLE, howExample, howSteps, type HowAudience, type HowExample } from '../models/howItWorks';
import { MOCK_SESSIONS } from '../models/sessions';
import { summitHours } from '../models/summitDay';
import { useSummitContent } from '../services/summitContent';
import { rgba, vibeFor } from '../models/verseVibes';

export default function HowTheSummitWorks({
  audience, discipline, current, className,
}: {
  audience: HowAudience;
  /** The discipline the pictures use; the first with tracks when left out. */
  discipline?: string | null;
  /** The step they are on (1 to 3), during sign-up. */
  current?: 1 | 2 | 3;
  className?: string;
}) {
  const steps = howSteps(audience);
  const example = howExample(MOCK_SESSIONS, discipline);
  const pictures = [<DisciplinesPicture key="d" example={example} />, <TracksPicture key="t" example={example} joins={steps[1].joins != null} />, <SchedulePicture key="s" example={example} />];
  const Title = audience === 'visitor' ? 'h3' : 'h2';
  return (
    <section aria-labelledby="how-it-works" className={className}>
      <Title id="how-it-works" className="font-display text-2xl font-bold tracking-tight">{HOW_IT_WORKS_TITLE}</Title>
      <ol className="mt-5 flex list-none flex-col p-0 lg:flex-row lg:items-start">
        {steps.map((step, i) => {
          const on = current === i + 1;
          return (
            <Fragment key={step.title}>
              {i > 0 && (
                <li aria-hidden role="presentation" className="flex w-24 shrink-0 justify-center py-1.5 text-emerald dark:text-primary lg:h-[164px] lg:w-14 lg:items-center lg:py-0">
                  <StepArrow />
                </li>
              )}
              <li aria-current={on ? 'step' : undefined} className="flex min-w-0 flex-1 items-center gap-4 lg:block">
                <Picture on={on}>{pictures[i]}</Picture>
                <div className="min-w-0 flex-1 lg:mt-4">
                  <p className="font-display text-[17px] font-bold leading-snug tracking-tight lg:text-lg">
                    <span className="text-emerald dark:text-primary">{i + 1}.</span> {step.title}
                  </p>
                  <p className="mt-1 max-w-[38ch] text-sm leading-relaxed text-muted-foreground lg:text-[15px]">{step.text}</p>
                  {step.joins && (
                    <div className="mt-2 max-w-[38ch] space-y-1.5 text-sm leading-relaxed text-muted-foreground lg:text-[15px]">
                      {step.joins.map((j) => (
                        <p key={j.type} className="flex gap-2">
                          <JoinIcon type={j.type} className="mt-[3px] h-4 w-4 shrink-0 text-emerald dark:text-primary" />
                          <span><strong className="font-semibold text-foreground">{j.title}:</strong> {j.text}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}

/** Points right between the columns, and down between the stacked steps on phones. */
function StepArrow() {
  return (
    <svg viewBox="0 0 48 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-7 rotate-90 lg:h-6 lg:w-12 lg:rotate-0">
      <path d="M3 13c12-3 26-3 41-1M34 3l11 9-10 9" />
    </svg>
  );
}

function Picture({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <div
      aria-hidden
      className={cn(
        'h-24 w-24 shrink-0 select-none overflow-hidden rounded-2xl border bg-secondary/40 p-2.5 lg:h-[164px] lg:w-full lg:p-3.5',
        on ? 'border-emerald dark:border-primary' : 'border-border',
      )}
    >
      {children}
    </div>
  );
}

/** Every discipline in its color, one of them chosen. */
function DisciplinesPicture({ example }: { example: HowExample }) {
  const { theme } = useTheme();
  return (
    <div className="grid h-full auto-rows-fr grid-cols-2 gap-1.5 lg:gap-2">
      {USER_DISCIPLINES.map((d) => {
        const vibe = vibeFor(d.name, theme);
        const chosen = d.name === example.discipline?.name;
        return (
          <div
            key={d.name}
            className="flex min-w-0 items-center justify-between gap-1 rounded-md px-1.5 lg:rounded-lg lg:px-2"
            style={{
              background: chosen ? vibe.accent : rgba(vibe.accent, 0.2),
              color: chosen ? vibe.background : vibe.accent,
            }}
          >
            <span className="hidden truncate text-[12px] font-bold lg:block">{d.label}</span>
            {chosen && <Check className="mx-auto h-3.5 w-3.5 shrink-0 lg:mx-0" />}
          </div>
        );
      })}
    </div>
  );
}

function JoinIcon({ type, className }: { type: 'participant' | 'spectator'; className?: string }) {
  const Icon = type === 'participant' ? User : Eye;
  return <Icon aria-hidden className={className} />;
}

/** A few of the chosen discipline's tracks, two of them ticked: one to participate in, one to spectate. */
function TracksPicture({ example, joins }: { example: HowExample; joins: boolean }) {
  const { theme } = useTheme();
  const vibe = vibeFor(example.discipline?.name, theme);
  const rows = example.tracks.length > 0 ? example.tracks : [
    { session: null, ticked: true, join: 'participant' as const }, { session: null, ticked: true, join: 'spectator' as const }, { session: null, ticked: false, join: null },
  ];
  return (
    <div className="flex h-full flex-col justify-center gap-1.5 lg:gap-2">
      {rows.map(({ session, ticked, join }, i) => (
        <div
          key={session?.id ?? i}
          className="flex min-h-0 max-h-10 min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 lg:gap-2 lg:rounded-lg lg:px-2.5"
          style={{ background: vibe.surface, color: vibe.text, boxShadow: `inset 0 0 0 1px ${rgba(vibe.accent, ticked ? 0.75 : 0.25)}` }}
        >
          <span
            className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full lg:h-[18px] lg:w-[18px]"
            style={{ background: ticked ? vibe.accent : 'transparent', color: vibe.background, boxShadow: `inset 0 0 0 1.5px ${rgba(vibe.accent, ticked ? 1 : 0.5)}` }}
          >
            {ticked && <Check className="h-2.5 w-2.5 lg:h-3 lg:w-3" />}
          </span>
          <Words text={session?.title} color={vibe.textDim} />
          {joins && join && (
            <span className="ml-auto flex shrink-0 items-center gap-1 text-[11px] font-bold" style={{ color: vibe.accent }}>
              <JoinIcon type={join} className="h-3 w-3 lg:h-3.5 lg:w-3.5" />
              <span className="hidden xl:inline">{join === 'participant' ? 'Participate' : 'Spectate'}</span>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** The day from its first hour to its last, with the ticked tracks and one from another discipline on it. */
function SchedulePicture({ example }: { example: HowExample }) {
  const { theme } = useTheme();
  useSummitContent();
  const hours = summitHours();
  const blocks = example.day.length > 0
    ? example.day.map((s) => ({ key: s.id, title: s.title, track: s.track }))
    : USER_DISCIPLINES.slice(0, 3).map((d) => ({ key: d.name, title: undefined, track: d.name }));
  return (
    <div className="flex h-full gap-2 lg:gap-3">
      <div className="hidden shrink-0 flex-col justify-between text-[11px] font-semibold text-muted-foreground lg:flex">
        <span>{hours?.start}</span>
        <span>{hours?.end}</span>
      </div>
      <div className="w-0.5 shrink-0 rounded-full bg-border" />
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 lg:gap-2">
        {blocks.map((b) => {
          const vibe = vibeFor(b.track, theme);
          return (
            <div
              key={b.key}
              className="flex min-h-0 min-w-0 flex-1 items-center rounded-md px-1.5 lg:rounded-lg lg:px-2.5"
              style={{ background: vibe.accent, color: vibe.background }}
            >
              <Words text={b.title} color={rgba(vibe.background, 0.55)} strong />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** A track's name, or a plain line where there is no room to read it. */
function Words({ text, color, strong = false }: { text?: string; color: string; strong?: boolean }) {
  return (
    <>
      <span className={cn('h-1 w-3/5 rounded-full', text && 'lg:hidden')} style={{ background: color, opacity: strong ? 1 : 0.6 }} />
      {text && <span className={cn('hidden min-w-0 truncate text-[13px] lg:block', strong ? 'font-bold' : 'font-semibold')}>{text}</span>}
    </>
  );
}
