// The expert's LinkedIn choice: attach it to their expert profile (with the
// link) or leave it off. In the Serve in this track popup and Edit profile.
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import LinkedInIcon from './LinkedInIcon';
import {
  LINKEDIN_CHOICE, LINKEDIN_CHOICE_ADMIN, LINKEDIN_URL_KEY, LINKEDIN_VISIBLE_KEY, linkedInVisible, type LinkedInVisible,
} from '../models/expertLinkedIn';

export default function ExpertLinkedInChoice({
  answers,
  onChange,
  compact = false,
  showHeading = true,
  audience = 'expert',
}: {
  answers: Record<string, string>;
  onChange: (key: string, value: string) => void;
  /** Edit profile's smaller type. */
  compact?: boolean;
  /** The popup has its own title, so it leaves out the LinkedIn heading. */
  showHeading?: boolean;
  /** An admin editing an expert: the question is about "their" LinkedIn. */
  audience?: 'expert' | 'admin';
}) {
  const copy = audience === 'admin' ? LINKEDIN_CHOICE_ADMIN : LINKEDIN_CHOICE;
  const visible = linkedInVisible(answers[LINKEDIN_VISIBLE_KEY]);
  const options: [LinkedInVisible, string][] = [['yes', copy.yes], ['no', copy.no]];
  return (
    <fieldset className="space-y-3">
      <legend className={cn(showHeading ? 'mb-2 flex items-center gap-2 font-semibold' : 'sr-only', compact ? 'text-sm' : 'text-[15px]')}>
        <LinkedInIcon size={16} />
        {copy.heading}
      </legend>
      <div className="space-y-1">
        <p className={cn(showHeading ? 'text-muted-foreground' : 'font-semibold', compact ? 'text-[13px]' : 'text-[15px]')}>{copy.prompt}</p>
        <p className={cn('text-muted-foreground', compact ? 'text-[12px]' : 'text-[13px]')}>{copy.places}</p>
      </div>
      {options.map(([value, label]) => (
        <label key={value} className={cn('flex cursor-pointer items-start gap-3 leading-relaxed', compact ? 'text-sm' : 'text-[15px]')}>
          <input
            type="radio"
            name="linkedin-visible"
            checked={visible === value}
            onChange={() => onChange(LINKEDIN_VISIBLE_KEY, value)}
            className="mt-1 h-[18px] w-[18px] shrink-0 accent-emerald"
          />
          <span>{label}</span>
        </label>
      ))}
      {visible === 'yes' && (
        <div className="pl-[30px]">
          <Label htmlFor="linkedin-url" className="mb-2 block text-[13px] font-semibold">{copy.urlLabel}</Label>
          <Input
            id="linkedin-url"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder={copy.urlHint}
            value={answers[LINKEDIN_URL_KEY] ?? ''}
            onChange={(e) => onChange(LINKEDIN_URL_KEY, e.target.value)}
            className={compact ? undefined : 'h-12 rounded-xl bg-secondary/40 text-[15px]'}
          />
        </div>
      )}
    </fieldset>
  );
}
