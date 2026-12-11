import OnboardingSteps from '@/features/agencies/components/onboarding/OnboardingSteps';
import { AuthPanel } from '../components/AuthLayout';

const PEAKS = [
  { x: 150, y: 200, r0: 20, rings: 14, step: 28, highlight: [3, 9] },
  { x: 640, y: 720, r0: 24, rings: 10, step: 30, highlight: [6] },
];

/** El panel de marca del registro: los tres pasos que siguen a crear la cuenta. */
export default function SignUpPanel() {
  return (
    <AuthPanel title="Así empiezas a vender" seed={34} peaks={PEAKS}>
      <div className="mt-8">
        <OnboardingSteps label="Pasos para empezar a vender" tone="hero" />
      </div>
    </AuthPanel>
  );
}
