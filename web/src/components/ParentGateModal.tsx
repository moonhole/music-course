import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import {
  createParentGateChallenge,
  verifyParentGateAnswer,
  type ParentGateChallenge,
} from '../engine/audienceMode';

interface ParentGateModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}

/**
 * Lightweight 1-second soft parent gate so young learners stay focused in Student Mode,
 * while parents & reviewers enter the Parent/Report Portal effortlessly with a single tap.
 */
export const ParentGateModal: React.FC<ParentGateModalProps> = ({ open, onClose, onUnlocked }) => {
  const [challenge, setChallenge] = useState<ParentGateChallenge>(() => createParentGateChallenge());
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setChallenge(createParentGateChallenge());
      setWrongMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const handlePick = (opt: number) => {
    if (verifyParentGateAnswer(challenge, opt)) {
      onUnlocked();
    } else {
      setWrongMsg('算错啦，请再选一次（此页面仅供家长查看成长报告与升学规划）');
      setChallenge(createParentGateChallenge());
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="家长中心快捷确认"
        className="w-full max-w-md rounded-xl border border-[#d4a853]/45 bg-[#16110d] p-6 text-[#f5eee2] shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#d4a853]/45 bg-[#251b12] text-[#e4c686]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#f8f1e5]">进入家长与成长评估中心</h2>
              <p className="text-xs text-[#a99b88]">防止孩子误触升学规划与档案重置，请家长轻点正确答案</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="cursor-pointer rounded-sm border border-[#d4a853]/25 p-1 text-[#b5a795] hover:border-[#d4a853] hover:text-[#fff]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-lg border border-[#d4a853]/30 bg-[#1e1711] p-4 text-center space-y-3.5">
          <div className="text-xs text-[#cbbda9]">请心算并点击正确答案：</div>
          <div className="font-display text-2xl font-bold tracking-wider text-[#f2d699]">
            {challenge.prompt}
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {challenge.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handlePick(opt)}
                className="cursor-pointer rounded-md border border-[#d4a853]/45 bg-[#140f0b] py-2.5 font-mono-num text-base font-bold text-[#f8f1e5] transition hover:border-[#d4a853] hover:bg-[#d4a853] hover:text-[#17110c]"
              >
                {opt}
              </button>
            ))}
          </div>
          {wrongMsg && <div className="text-xs text-[#f0a3ab]">{wrongMsg}</div>}
        </div>

        <div className="flex items-center justify-between text-xs text-[#9e907f]">
          <span>本会话验证通过后无需重复输入</span>
          <button
            type="button"
            onClick={onUnlocked}
            className="cursor-pointer underline decoration-[#d4a853]/50 underline-offset-4 hover:text-[#e4c686]"
          >
            演示快速直通 →
          </button>
        </div>
      </div>
    </div>
  );
};
