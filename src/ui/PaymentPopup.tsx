import { useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { trackPayResponse, markPopupShown } from '../lib/analytics';

interface PaymentPopupProps {
  open: boolean;
  onClose: () => void;
}

export default function PaymentPopup({ open, onClose }: PaymentPopupProps) {
  const [selected, setSelected] = useState<'yes' | 'maybe' | 'no' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!selected) return;
    trackPayResponse(selected);
    markPopupShown();
    setSubmitted(true);
    setTimeout(onClose, 2000);
  };

  const handleClose = () => {
    markPopupShown();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-md">
        {submitted ? (
          <div className="text-center py-6">
            <p className="text-lg font-semibold text-foreground">Thank you for helping us improve 🙌</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-foreground">🚀 Trial Version Feedback</h2>
            </div>
            <div className="space-y-3 text-sm text-foreground">
              <p>This is a small student-built trial tool.</p>
              <p>If enough students find it useful, we'll keep improving it and adding more features.</p>
              <p className="font-medium">
                If this tool allowed you to generate 5 handwritten notes for Rs 50 total (Rs 10 per use), would that feel reasonable to you?
              </p>
            </div>
            <RadioGroup value={selected ?? ''} onValueChange={(v) => setSelected(v as 'yes' | 'maybe' | 'no')}>
              <div className="flex items-center gap-3">
                <RadioGroupItem value="yes" id="pay-yes" />
                <Label htmlFor="pay-yes" className="cursor-pointer">Yes, that sounds fair</Label>
              </div>
              <div className="flex items-center gap-3">
                <RadioGroupItem value="maybe" id="pay-maybe" />
                <Label htmlFor="pay-maybe" className="cursor-pointer">Maybe, if it improves</Label>
              </div>
              <div className="flex items-center gap-3">
                <RadioGroupItem value="no" id="pay-no" />
                <Label htmlFor="pay-no" className="cursor-pointer">No, I wouldn't pay</Label>
              </div>
            </RadioGroup>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={handleClose}>Close</Button>
              <Button onClick={handleSubmit} disabled={!selected}>Submit</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
