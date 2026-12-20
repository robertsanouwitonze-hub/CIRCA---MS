import { useState, type FormEvent } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Button, Field, Input, Textarea } from '../components/ui';
import { db, generateId, parseFriendlyError } from '../lib/firebase';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (name.trim().length < 2 || !email.includes('@') || subject.trim().length < 2 || message.trim().length < 5) {
      setError('Please complete all required fields with valid information.');
      return;
    }

    setSubmitting(true);
    try {
      const id = generateId('msg');
      await setDoc(doc(db, 'contact_messages', id), {
        id,
        name: name.trim().slice(0, 140),
        email: email.trim().toLowerCase().slice(0, 160),
        organization: organization.trim().slice(0, 160),
        subject: subject.trim().slice(0, 180),
        message: message.trim().slice(0, 2500),
        status: 'New',
        createdAt: serverTimestamp(),
      });
      setSuccess(true);
      setName('');
      setEmail('');
      setOrganization('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs font-medium text-blue-800">Contact CIRCA</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Reach CIRCA Academy Administration
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Use this form for school onboarding inquiries, invitation requests, restoration follow-ups, or technical support. Messages are stored securely in the platform database for review by authorized Academy staff.
          </p>
          <div className="pt-4 border-t border-slate-200 space-y-2 text-sm text-slate-700">
            <p><span className="font-semibold text-slate-900">Region:</span> Kigali, Rwanda</p>
            <p><span className="font-semibold text-slate-900">Availability:</span> Monday – Friday, 08:00 – 17:00 CAT</p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <Alert tone="error" title="Could not send message">{error}</Alert>}
            {success && (
              <Alert tone="success" title="Message received">
                Your inquiry has been recorded for CIRCA Academy review. An authorized administrator will follow up using the email address you provided.
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Full Name">
                <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Jean Bosco N." />
              </Field>
              <Field label="Email Address">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="name@school.rw" />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="School / Organization" hint="Optional">
                <Input value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Official school name" />
              </Field>
              <Field label="Subject">
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="Onboarding inquiry" />
              </Field>
            </div>

            <Field label="Message">
              <Textarea
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                placeholder="Share details about your school or request..."
              />
            </Field>

            <Button type="submit" disabled={submitting} size="lg">
              {submitting ? 'Submitting...' : 'Send Inquiry'}
            </Button>
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}
