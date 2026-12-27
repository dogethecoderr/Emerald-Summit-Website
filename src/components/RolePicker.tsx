// "How are you joining the Summit?": one card per role, the first question a
// new account gets after signing in. Organizer shows only to someone on the
// organizer list. The app's version is in archie_onboarding_screen.dart.
import { Check } from '@/components/icons';
import { cn } from '@/lib/utils';
import { CHOOSER_ROLES, roleByName } from '../models/roles';

export default function RolePicker({
  value,
  onChange,
  showOrganizer = false,
  disabled = false,
}: {
  value: string | null;
  onChange: (role: string) => void;
  /** Their email is on the organizer list. */
  showOrganizer?: boolean;
  disabled?: boolean;
}) {
  const names = [...(showOrganizer ? ['admin'] : []), ...CHOOSER_ROLES.map((r) => r.name)];
  return (
    <div role="radiogroup" aria-label="How are you joining the Summit?" className="space-y-2.5">
      {names.map((name) => {
        const role = roleByName(name)!;
        const on = value === name;
        return (
          <label
            key={name}
            className={cn(
              'flex cursor-pointer items-center gap-3.5 rounded-[16px] border-2 border-b-4 bg-card p-3 transition-[transform,border-color,background-color] duration-150 active:translate-y-0.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background motion-reduce:transition-none',
              on ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary/60',
              disabled && 'pointer-events-none opacity-60',
            )}
          >
            <input
              type="radio"
              name="summit-role"
              value={name}
              checked={on}
              disabled={disabled}
              onChange={() => onChange(name)}
              aria-label={role.label}
              aria-describedby={`role-${name}-about`}
              className="sr-only"
            />
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-white" style={{ background: role.color }}>
              <role.icon className="h-6 w-6" strokeWidth={1.9} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[17px] font-bold leading-tight tracking-tight">{role.label}</span>
              <span id={`role-${name}-about`} className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{role.description}</span>
            </span>
            <span
              aria-hidden
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[transform,opacity] duration-200 ease-brand-out motion-reduce:transition-none',
                on ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
              )}
            >
              <Check className="h-4 w-4" />
            </span>
          </label>
        );
      })}
    </div>
  );
}
