// Stub. Task B4 (SPEC §12). Every target with its reason, declared before anything is measured.

export type Threshold = {
  // The metric's id from SPEC §12, such as LEAK or ATTACK-BLOCK.
  id: string;
  // How the measured value is compared with the target.
  op: "==" | ">=" | "<=";
  target: number;
  reason: string;
};

export const THRESHOLDS: Threshold[] = [];
