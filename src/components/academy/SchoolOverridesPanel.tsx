import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Alert, Button, EmptyState, Field, Input, Select, StatusText, Textarea } from '../ui';
import { MODULE_METADATA, toPlainSnapshot } from '../../lib/controlCenter';
import { db, generateId, parseFriendlyError, recordAuditLog } from '../../lib/firebase';
import type {
  GlobalControlConfig,
  ModuleKey,
  School,
  SchoolSettingsOverride,
  SchoolStatus,
  SubscriptionTier,
} from '../../types/circa';

export function SchoolOverridesPanel({
  schools,
  globalConfig,
  actorUid,
  actorEmail,
  onStatusAction,
  onRefresh,
}: {
  schools: School[];
  globalConfig: GlobalControlConfig;
  actorUid: string;
  actorEmail: string;
  onStatusAction: (school: School, nextStatus: SchoolStatus) => void;
  onRefresh: () => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState(schools[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const defaultOverride = (schoolId: string): SchoolSettingsOverride => {
    const tier = globalConfig.defaultTier;
    const limits = globalConfig.tierLimits[tier];
    return {
      schoolId,
      tier,
      isPilot: tier === 'Pilot',
      enabledModules: { ...globalConfig.globalModules },
      maxStudents: limits.maxStudents,
      maxStaff: limits.maxStaff,
      maxClassrooms: limits.maxClassrooms,
      maxDepartments: limits.maxDepartments,
      customAcademicYear: '',
      customTerm: '',
      notes: '',
      updatedByUid: actorUid,
      updatedAt: null,
    };
  };

  const [form, setForm] = useState<SchoolSettingsOverride>(() =>
    defaultOverride(schools[0]?.id || '')
  );

  useEffect(() => {
    if (!selectedId && schools[0]?.id) {
      setSelectedId(schools[0].id);
    }
  }, [schools, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLoading(true);
    setFeedback(null);
    getDoc(doc(db, 'school_settings', selectedId))
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data() as SchoolSettingsOverride;
          setForm({
            ...defaultOverride(selectedId),
            ...data,
            enabledModules: {
              ...globalConfig.globalModules,
              ...(data.enabledModules || {}),
            },
          });
        } else {
          setForm(defaultOverride(selectedId));
        }
      })
      .catch(() => {
        if (active) setForm(defaultOverride(selectedId));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const selectedSchool = schools.find((s) => s.id === selectedId);

  const handleApplyTier = (tier: SubscriptionTier) => {
    const limits = globalConfig.tierLimits[tier];
    setForm((prev) => ({
      ...prev,
      tier,
      isPilot: tier === 'Pilot',
      maxStudents: limits.maxStudents,
      maxStaff: limits.maxStaff,
      maxClassrooms: limits.maxClassrooms,
      maxDepartments: limits.maxDepartments,
    }));
  };

  const handleSave = async () => {
    if (!selectedSchool) return;
    setSaving(true);
    setFeedback(null);
    try {
      const clampedModules = { ...form.enabledModules };
      (Object.keys(clampedModules) as ModuleKey[]).forEach((k) => {
        // School overrides can NEVER re-enable a module disabled globally
        if (!globalConfig.globalModules[k]) clampedModules[k] = false;
      });

      const payload: SchoolSettingsOverride = {
        schoolId: selectedSchool.id,
        tier: form.tier,
        isPilot: Boolean(form.isPilot),
        enabledModules: clampedModules,
        maxStudents: Math.max(10, Math.min(20000, Math.round(Number(form.maxStudents) || 100))),
        maxStaff: Math.max(5, Math.min(2000, Math.round(Number(form.maxStaff) || 20))),
        maxClassrooms: Math.max(1, Math.min(500, Math.round(Number(form.maxClassrooms) || 10))),
        maxDepartments: Math.max(1, Math.min(200, Math.round(Number(form.maxDepartments) || 5))),
        customAcademicYear: form.customAcademicYear.trim().slice(0, 20),
        customTerm: form.customTerm.trim().slice(0, 40),
        notes: form.notes.trim().slice(0, 1000),
        updatedByUid: actorUid,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'school_settings', selectedSchool.id), payload);

      const histId = generateId('chist');
      await setDoc(doc(db, 'config_history', histId), {
        id: histId,
        scope: 'school',
        schoolId: selectedSchool.id,
        category: 'schools',
        versionLabel: `school_${Date.now().toString(36)}`,
        changeSummary: `Updated overrides for ${selectedSchool.name} (${payload.tier}, pilot=${payload.isPilot}).`,
        snapshot: toPlainSnapshot({ ...payload, updatedAt: null }),
        actorUid,
        actorEmail,
        createdAt: serverTimestamp(),
      });

      await recordAuditLog({
        scope: 'platform',
        schoolId: selectedSchool.id,
        actorRole: 'academy_owner',
        action: 'school_settings_updated',
        targetType: 'school_settings',
        targetId: selectedSchool.id,
        summary: `Updated plan (${payload.tier}), module overrides, and limits for ${selectedSchool.name}.`,
        outcome: 'Success',
      });

      setForm((prev) => ({ ...prev, enabledModules: clampedModules }));
      await onRefresh();
      setFeedback({ tone: 'success', text: `Saved overrides for ${selectedSchool.name}.` });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setSaving(false);
    }
  };

  if (schools.length === 0) {
    return (
      <EmptyState
        title="No registered schools yet"
        description="Approve a school application in School Management to configure per-school modules, plan tiers, and resource limits."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end gap-4">
        <div className="flex-1 max-w-md">
          <Field label="Select School to Configure">
            <Select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.district} — {s.status})
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {selectedSchool && (
          <div className="flex items-center gap-2">
            <StatusText status={selectedSchool.status} />
            {selectedSchool.status === 'Active' ? (
              <Button
                size="sm"
                variant="danger"
                onClick={() => onStatusAction(selectedSchool, 'Suspended')}
              >
                Suspend
              </Button>
            ) : selectedSchool.status === 'Suspended' ? (
              <Button size="sm" onClick={() => onStatusAction(selectedSchool, 'Active')}>
                Reactivate
              </Button>
            ) : null}
          </div>
        )}
      </div>

      {feedback && (
        <Alert tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      {loading ? (
        <p className="text-sm text-slate-500 py-8">Loading school configuration...</p>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Assigned Plan Tier" hint="Selecting a tier fills default limits below.">
              <Select
                value={form.tier}
                onChange={(e) => handleApplyTier(e.target.value as SubscriptionTier)}
              >
                <option value="Pilot">Pilot</option>
                <option value="Standard">Standard</option>
                <option value="Enterprise">Enterprise</option>
              </Select>
            </Field>
            <div className="flex items-center pt-6">
              <label className="flex items-center gap-3 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPilot}
                  onChange={(e) => setForm((p) => ({ ...p, isPilot: e.target.checked }))}
                />
                <span>Enroll school in Pilot release group &amp; pilot announcements</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Max Students">
              <Input
                type="number"
                min={10}
                max={20000}
                value={form.maxStudents}
                onChange={(e) => setForm((p) => ({ ...p, maxStudents: Number(e.target.value) }))}
              />
            </Field>
            <Field label="Max Staff & Parents">
              <Input
                type="number"
                min={5}
                max={2000}
                value={form.maxStaff}
                onChange={(e) => setForm((p) => ({ ...p, maxStaff: Number(e.target.value) }))}
              />
            </Field>
            <Field label="Max Classrooms">
              <Input
                type="number"
                min={1}
                max={500}
                value={form.maxClassrooms}
                onChange={(e) => setForm((p) => ({ ...p, maxClassrooms: Number(e.target.value) }))}
              />
            </Field>
            <Field label="Max Departments">
              <Input
                type="number"
                min={1}
                max={200}
                value={form.maxDepartments}
                onChange={(e) => setForm((p) => ({ ...p, maxDepartments: Number(e.target.value) }))}
              />
            </Field>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-900">
              Module Overrides for {selectedSchool?.name}
            </h4>
            <p className="text-xs text-slate-500">
              Disabled global modules are locked off and cannot be enabled per school.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MODULE_METADATA.map((mod) => {
                const globallyEnabled = globalConfig.globalModules[mod.key];
                const checked = globallyEnabled && form.enabledModules[mod.key];
                return (
                  <label
                    key={mod.key}
                    className={`flex items-start gap-3 p-3 border rounded-md ${
                      globallyEnabled
                        ? 'border-slate-200 bg-white cursor-pointer hover:bg-slate-50'
                        : 'border-slate-200 bg-slate-100 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      disabled={!globallyEnabled}
                      checked={checked}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          enabledModules: { ...p.enabledModules, [mod.key]: e.target.checked },
                        }))
                      }
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        {mod.label}{' '}
                        {!globallyEnabled && (
                          <span className="text-xs font-normal text-red-700">(Globally Off)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{mod.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Custom Academic Year Override" hint={`Blank uses global (${globalConfig.currentAcademicYear})`}>
              <Input
                value={form.customAcademicYear}
                onChange={(e) => setForm((p) => ({ ...p, customAcademicYear: e.target.value }))}
                placeholder={globalConfig.currentAcademicYear}
              />
            </Field>
            <Field label="Custom Term Override" hint={`Blank uses global (${globalConfig.currentTerm})`}>
              <Input
                value={form.customTerm}
                onChange={(e) => setForm((p) => ({ ...p, customTerm: e.target.value }))}
                placeholder={globalConfig.currentTerm}
              />
            </Field>
          </div>

          <Field label="Internal Academy Notes (Not visible to parents or students)">
            <Textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Pilot contract terms, special onboarding instructions..."
            />
          </Field>

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving Override...' : 'Save School Overrides'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
