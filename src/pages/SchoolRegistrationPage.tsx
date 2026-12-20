import { useEffect, useState, type FormEvent } from 'react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, increment } from 'firebase/firestore';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Button, Field, Input, Select, Textarea } from '../components/ui';
import { useRouter } from '../context/RouterContext';
import { db, generateId, parseFriendlyError } from '../lib/firebase';
import { RWANDA_DISTRICTS, type AcademyInvitation, type SchoolType } from '../types/circa';

export function SchoolRegistrationPage() {
  const { params, navigate } = useRouter();
  const inviteId = (params.get('invite') || '').trim();

  const [inviteStatus, setInviteStatus] = useState<'none' | 'loading' | 'valid' | 'invalid'>(
    inviteId ? 'loading' : 'none'
  );
  const [inviteMessage, setInviteMessage] = useState('');
  const [invitation, setInvitation] = useState<AcademyInvitation | null>(null);
  const [publicAllowed, setPublicAllowed] = useState(true);

  const [schoolName, setSchoolName] = useState('');
  const [schoolType, setSchoolType] = useState<SchoolType>('Secondary');
  const [district, setDistrict] = useState<string>('Gasabo');
  const [sector, setSector] = useState('');
  const [location, setLocation] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPosition, setOwnerPosition] = useState('Headteacher');
  const [contactPhone, setContactPhone] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedAppId, setSubmittedAppId] = useState('');

  useEffect(() => {
    let active = true;
    async function loadRegistrationRules() {
      try {
        const cfgSnap = await getDoc(doc(db, 'platform_settings', 'config'));
        if (active && cfgSnap.exists()) {
          const data = cfgSnap.data();
          if (data.publicRegistrationEnabled === false) {
            setPublicAllowed(false);
          }
        }
      } catch {
        // Default allowed unless explicitly disabled
      }

      if (!inviteId) return;
      try {
        const invSnap = await getDoc(doc(db, 'academy_invitations', inviteId));
        if (!active) return;
        if (!invSnap.exists()) {
          setInviteStatus('invalid');
          setInviteMessage('This invitation link was not found or is invalid.');
          return;
        }
        const inv = invSnap.data() as AcademyInvitation;
        if (inv.status === 'Revoked') {
          setInviteStatus('invalid');
          setInviteMessage('This invitation link has been revoked by CIRCA Academy.');
        } else if (inv.expiresAtMs < Date.now()) {
          setInviteStatus('invalid');
          setInviteMessage('This invitation link has expired.');
        } else if (inv.usedCount >= inv.maxUses) {
          setInviteStatus('invalid');
          setInviteMessage('This invitation link has reached its maximum permitted usage.');
        } else {
          setInvitation(inv);
          setInviteStatus('valid');
          if (inv.targetEmail) setOfficialEmail(inv.targetEmail);
        }
      } catch (err) {
        if (active) {
          setInviteStatus('invalid');
          setInviteMessage(parseFriendlyError(err));
        }
      }
    }
    loadRegistrationRules();
    return () => {
      active = false;
    };
  }, [inviteId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (inviteId && inviteStatus !== 'valid') {
      setError('This invitation cannot be used to register a school.');
      return;
    }
    if (!inviteId && !publicAllowed) {
      setError('Public school registration is currently closed. An official Academy invitation link is required.');
      return;
    }
    if (
      schoolName.trim().length < 2 ||
      sector.trim().length < 2 ||
      location.trim().length < 2 ||
      !officialEmail.includes('@') ||
      ownerName.trim().length < 2 ||
      contactPhone.trim().length < 6
    ) {
      setError('Please complete all required school and administrator fields.');
      return;
    }

    setSubmitting(true);
    try {
      const appId = generateId('app');
      await setDoc(doc(db, 'school_applications', appId), {
        id: appId,
        schoolName: schoolName.trim().slice(0, 160),
        schoolType,
        district,
        sector: sector.trim().slice(0, 100),
        location: location.trim().slice(0, 200),
        officialEmail: officialEmail.trim().toLowerCase().slice(0, 160),
        ownerName: ownerName.trim().slice(0, 140),
        ownerPosition: ownerPosition.trim().slice(0, 100),
        contactPhone: contactPhone.trim().slice(0, 40),
        additionalInfo: additionalInfo.trim().slice(0, 2000),
        invitationId: invitation ? invitation.id : '',
        status: 'Pending',
        decisionNotes: '',
        decidedByUid: '',
        approvedSchoolId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (invitation) {
        try {
          await updateDoc(doc(db, 'academy_invitations', invitation.id), {
            usedCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-fatal if concurrent use limit hit
        }
      }

      setSubmittedAppId(appId);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedAppId) {
    return (
      <PublicLayout>
        <div className="max-w-xl mx-auto px-6 py-20">
          <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-5">
            <Alert tone="success" title="Application submitted">
              Your school registration request for <strong>{schoolName}</strong> is now saved with status <strong>Pending</strong>.
            </Alert>
            <div className="text-sm text-slate-600 space-y-2 leading-relaxed">
              <p>
                Reference ID: <span className="font-mono text-slate-900">{submittedAppId}</span>
              </p>
              <p>
                CIRCA Academy will review your application and record an approval, rejection, or request for additional information. Once approved, you will activate your school owner account using your registered official email ({officialEmail}).
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <Button onClick={() => navigate('/')}>Return Home</Button>
              <Button variant="secondary" onClick={() => navigate('/login/school')}>
                Go to School Login
              </Button>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-6 py-14 space-y-8">
        <header className="space-y-2 border-b border-slate-200 pb-6">
          <p className="text-xs font-medium text-blue-800">School Onboarding</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            School Registration Request
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Submitting this form registers a pending application for review by CIRCA Academy. Invitation links do not grant automatic approval.
          </p>
        </header>

        {inviteStatus === 'loading' && (
          <Alert tone="info">Validating invitation link...</Alert>
        )}
        {inviteStatus === 'valid' && invitation && (
          <Alert tone="success" title="Valid Academy invitation detected">
            Registering under invitation: <strong>{invitation.label}</strong>. Complete the details below to submit your application for review.
          </Alert>
        )}
        {inviteStatus === 'invalid' && (
          <Alert tone="error" title="Invitation unavailable">
            {inviteMessage}
          </Alert>
        )}
        {!inviteId && !publicAllowed && (
          <Alert tone="warning" title="Public registration closed">
            CIRCA Academy currently requires an official invitation link to register a new school. Contact administration to request an invitation.
          </Alert>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-lg p-8 space-y-6"
        >
          {error && <Alert tone="error" title="Submission failed">{error}</Alert>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Official School Name">
              <Input
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                required
                placeholder="e.g. Kigali Science Academy"
              />
            </Field>
            <Field label="School Type">
              <Select
                value={schoolType}
                onChange={(e) => setSchoolType(e.target.value as SchoolType)}
              >
                <option value="Primary">Primary</option>
                <option value="Secondary">Secondary</option>
                <option value="Combined">Combined</option>
                <option value="Other">Other</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="District (Rwanda)">
              <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
                {RWANDA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Sector">
              <Input
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                required
                placeholder="e.g. Kimironko"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Physical Location / Cell">
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
                placeholder="Street, cell, or campus landmark"
              />
            </Field>
            <Field label="Official School Email">
              <Input
                type="email"
                value={officialEmail}
                onChange={(e) => setOfficialEmail(e.target.value)}
                required
                disabled={Boolean(invitation?.targetEmail)}
                placeholder="admin@school.rw"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Owner / Headteacher Name">
              <Input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                required
                placeholder="Full legal name"
              />
            </Field>
            <Field label="Position">
              <Input
                value={ownerPosition}
                onChange={(e) => setOwnerPosition(e.target.value)}
                required
                placeholder="Headteacher"
              />
            </Field>
            <Field label="Contact Phone">
              <Input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                required
                placeholder="+250788..."
              />
            </Field>
          </div>

          <Field label="Additional Information" hint="Optional enrollment size, accreditation details, or notes">
            <Textarea
              rows={4}
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
              placeholder="Include any context useful for CIRCA Academy review..."
            />
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              All fields are validated before saving to Firestore.
            </span>
            <Button
              type="submit"
              size="lg"
              disabled={submitting || (Boolean(inviteId) && inviteStatus !== 'valid') || (!inviteId && !publicAllowed)}
            >
              {submitting ? 'Submitting Application...' : 'Submit School Application'}
            </Button>
          </div>
        </form>
      </div>
    </PublicLayout>
  );
}
