// The bar across sign-up. It covers every step a new account goes through:
// Archie's questions, the agreement, BeAMentor for an expert, and Pick your
// tracks. It fills only for steps already done, so it is never full while
// something is left. The app's lib/widgets/sign_up_progress.dart follows the
// same rules.
import { cn } from '@/lib/utils';
import { signUpProgress, type SignUpStage } from '../models/signUpProgress';

export default function SignUpProgress({
  role,
  subtype,
  stage,
  question = 0,
  className,
}: {
  role: string | undefined;
  subtype?: string | null;
  stage: SignUpStage;
  /** On the questions, how many are already answered. */
  question?: number;
  className?: string;
}) {
  const { done, total } = signUpProgress(role, subtype, stage, question);
  return (
    <div
      role="progressbar"
      aria-label="Sign-up progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className={cn('h-3 overflow-hidden rounded-full bg-secondary', className)}
    >
      <div
        className="h-full rounded-full bg-emerald transition-[width] duration-[420ms] ease-out motion-reduce:transition-none"
        style={{ width: `${(done / total) * 100}%` }}
      />
    </div>
  );
}
