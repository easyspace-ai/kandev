"use client";

import { Button } from "@kandev/ui/button";
import { IconArrowLeft, IconArrowRight, IconRocket } from "@tabler/icons-react";

const STEP_COUNT = 3;

type DesignWizardFooterProps = {
  step: number;
  canAdvance: boolean;
  submitting: boolean;
  onBack: () => void;
  onNext: () => void;
  onSubmit: () => void;
};

export function DesignWizardFooter({
  step,
  canAdvance,
  submitting,
  onBack,
  onNext,
  onSubmit,
}: DesignWizardFooterProps) {
  const isLast = step === STEP_COUNT - 1;

  return (
    <div className="mt-8 flex items-center justify-between">
      <div>
        {step > 0 ? (
          <Button variant="ghost" onClick={onBack} className="cursor-pointer">
            <IconArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Button>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        {isLast ? (
          <Button onClick={onSubmit} disabled={submitting} className="cursor-pointer">
            <IconRocket className="mr-1 h-4 w-4" />
            {submitting ? "Creating..." : "Create workspace"}
          </Button>
        ) : (
          <Button onClick={onNext} disabled={!canAdvance} className="cursor-pointer">
            Next
            <IconArrowRight className="ml-1 h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

export const designSetupStepCount = STEP_COUNT;
