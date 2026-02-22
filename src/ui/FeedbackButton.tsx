import { useState } from 'react';
import { MessageSquare, Star, X } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { saveFeedback } from '../lib/analytics';

export default function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [liked, setLiked] = useState('');
  const [issues, setIssues] = useState('');
  const [useAgain, setUseAgain] = useState<string>('');
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    saveFeedback({
      rating,
      liked,
      issues,
      useAgain: useAgain === 'yes' ? true : useAgain === 'no' ? false : null,
      email,
      timestamp: Date.now(),
    });
    setSubmitted(true);
    setTimeout(() => { setOpen(false); setSubmitted(false); resetForm(); }, 2000);
  };

  const resetForm = () => {
    setRating(0);
    setLiked('');
    setIssues('');
    setUseAgain('');
    setEmail('');
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg hover:opacity-90 transition-opacity"
      >
        <MessageSquare className="h-4 w-4" />
        Give Feedback
      </button>

      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); setSubmitted(false); } }}>
        <DialogContent className="max-w-md">
          {submitted ? (
            <div className="text-center py-6">
              <p className="text-lg font-semibold text-foreground">Thank you for your feedback! 🎉</p>
            </div>
          ) : (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-foreground">Give Feedback</h2>

              {/* Rating */}
              <div>
                <Label className="text-sm font-semibold mb-2 block">Rating</Label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map(s => (
                    <button key={s} onClick={() => setRating(s)} className="p-0.5">
                      <Star className={`h-6 w-6 transition-colors ${s <= rating ? 'text-primary fill-primary' : 'text-muted-foreground/30 hover:text-primary/50'}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-sm font-semibold mb-1 block">What did you like?</Label>
                <Textarea value={liked} onChange={e => setLiked(e.target.value)} placeholder="Tell us what worked well..." rows={2} />
              </div>

              <div>
                <Label className="text-sm font-semibold mb-1 block">What didn't work?</Label>
                <Textarea value={issues} onChange={e => setIssues(e.target.value)} placeholder="Any issues or suggestions..." rows={2} />
              </div>

              <div>
                <Label className="text-sm font-semibold mb-2 block">Would you use this again?</Label>
                <RadioGroup value={useAgain} onValueChange={setUseAgain} className="flex gap-4">
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="yes" id="fb-yes" />
                    <Label htmlFor="fb-yes" className="cursor-pointer">Yes</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="no" id="fb-no" />
                    <Label htmlFor="fb-no" className="cursor-pointer">No</Label>
                  </div>
                </RadioGroup>
              </div>

              <div>
                <Label className="text-sm font-semibold mb-1 block">Email (optional)</Label>
                <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" type="email" />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSubmit} disabled={rating === 0}>Submit</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
