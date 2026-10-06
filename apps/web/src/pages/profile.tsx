import React, { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { ApiClient } from '../lib/api';
import {
  User,
  Building2,
  BookOpen,
  GraduationCap,
  MapPin,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [institutionId, setInstitutionId] = useState('');
  const [degree, setDegree] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');
  const [skillsString, setSkillsString] = useState('');
  const [interestsString, setInterestsString] = useState('');
  const [careerInterestsString, setCareerInterestsString] = useState('');

  // Ambassador application state
  const [ambassadorReason, setAmbassadorReason] = useState('');
  const [ambassadorSuccess, setAmbassadorSuccess] = useState(false);
  const [ambassadorLoading, setAmbassadorLoading] = useState(false);

  useEffect(() => {
    ApiClient.getInstitutions().then((res) => {
      if (res.success && res.data) setInstitutions(res.data);
    });
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name);
      if (user.profile) {
        setInstitutionId(user.profile.institutionId || '');
        setDegree(user.profile.degree || '');
        setDepartment(user.profile.department || '');
        setAcademicYear(user.profile.academicYear || '');
        setLocation(user.profile.location || '');
        setBio(user.profile.bio || '');
        setSkillsString((user.profile.skills || []).join(', '));
        setInterestsString((user.profile.interests || []).join(', '));
        setCareerInterestsString((user.profile.careerInterests || []).join(', '));
      }
    }
  }, [user]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    const skills = skillsString.split(',').map((s) => s.trim()).filter(Boolean);
    const interests = interestsString.split(',').map((s) => s.trim()).filter(Boolean);
    const careerInterests = careerInterestsString.split(',').map((s) => s.trim()).filter(Boolean);

    try {
      const res = await ApiClient.updateMe({
        name: name.trim(),
        institutionId: institutionId || null,
        degree: degree.trim() || null,
        department: department.trim() || null,
        academicYear: academicYear.trim() || null,
        location: location.trim() || null,
        bio: bio.trim() || null,
        skills,
        interests,
        careerInterests
      });

      if (res.success) {
        setSuccess(true);
        await refreshUser();
        setTimeout(() => setSuccess(false), 2500);
      } else {
        setError(res.error?.message || 'Failed to update profile');
      }
    } catch {
      setError('An error occurred while saving');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyAmbassador = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ambassadorReason.trim()) return;

    setAmbassadorLoading(true);
    try {
      const res = await ApiClient.applyAmbassador(ambassadorReason.trim());
      if (res.success) {
        setAmbassadorSuccess(true);
        await refreshUser();
      }
    } catch {
      alert('Failed to submit ambassador application');
    } finally {
      setAmbassadorLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-xs text-slate-500">Please log in to manage your student profile.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Student Profile & Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Personalize your academic background, skills, and target career domains.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Form */}
        <div className="lg:col-span-2">
          <form
            onSubmit={handleProfileSave}
            className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 sm:p-8 space-y-6"
          >
            {success && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Profile updated successfully!</span>
              </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{error}</span>
              </div>
            )}

            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email (Account)</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            {/* Institution & Degree */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">University / Institute</label>
                <select
                  value={institutionId}
                  onChange={(e) => setInstitutionId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                >
                  <option value="">Select Institution</option>
                  {institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Degree Program</label>
                <input
                  type="text"
                  placeholder="e.g. B.Tech Computer Science"
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Department & Academic Year */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  placeholder="e.g. Computer Science & Engg."
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Academic Year</label>
                <input
                  type="text"
                  placeholder="e.g. 3rd Year / 2026 Batch"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Location */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Campus City / Region</label>
              <input
                type="text"
                placeholder="e.g. New Delhi, Bangalore, Mumbai"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            {/* Skills */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Skills (Comma-separated)</label>
              <input
                type="text"
                placeholder="Python, PyTorch, React, TypeScript, C++, ROS"
                value={skillsString}
                onChange={(e) => setSkillsString(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            {/* Interests & Career Interests */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Interests</label>
                <input
                  type="text"
                  placeholder="Generative AI, Web3, Hackathons"
                  value={interestsString}
                  onChange={(e) => setInterestsString(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Career Interests</label>
                <input
                  type="text"
                  placeholder="AI Research Scientist, SWE, Quant"
                  value={careerInterestsString}
                  onChange={(e) => setCareerInterestsString(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Bio */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Bio / Summary</label>
              <textarea
                rows={3}
                placeholder="Brief summary about yourself..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none resize-none"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 bg-[#173B8F] hover:bg-[#0B1F44] text-white font-bold text-xs rounded-xl shadow transition-all"
              >
                {loading ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>

        {/* Right Sidebar: Role status & Ambassador Application */}
        <div className="space-y-6">
          {/* Role Status Card */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
            <h3 className="font-bold text-sm text-slate-900">Ecosystem Role</h3>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-3">
              <div className="p-2 bg-blue-100 text-blue-900 rounded-xl font-bold">
                {user.role === 'ADMIN' ? '👨‍💼' : user.role === 'AMBASSADOR' ? '🛡️' : '👨‍🎓'}
              </div>
              <div>
                <span className="font-bold text-xs text-slate-900 block">{user.role}</span>
                <span className="text-[11px] text-slate-500">
                  {user.role === 'ADMIN'
                    ? 'Platform Authority'
                    : user.role === 'AMBASSADOR'
                    ? 'Authorized Reviewer & Verifier'
                    : 'Community Student Contributor'}
                </span>
              </div>
            </div>
          </div>

          {/* Become an Ambassador Card */}
          {user.role === 'USER' && (
            <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-3xl border border-emerald-200 p-6 space-y-4">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h4>Become a Campus Ambassador</h4>
              </div>

              <p className="text-xs text-emerald-950/80 leading-relaxed">
                Ambassadors review crowd-sourced submissions from their universities, verify official sources, and ensure accuracy for thousands of students.
              </p>

              {user.status === 'PENDING_AMBASSADOR' || ambassadorSuccess ? (
                <div className="p-3 bg-white/80 rounded-2xl border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Your application is under administrative review.</span>
                </div>
              ) : (
                <form onSubmit={handleApplyAmbassador} className="space-y-3">
                  <textarea
                    rows={3}
                    required
                    placeholder="Why would you like to become an Ambassador for your campus?"
                    value={ambassadorReason}
                    onChange={(e) => setAmbassadorReason(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-600 focus:outline-none resize-none"
                  />
                  <button
                    type="submit"
                    disabled={ambassadorLoading}
                    className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
                  >
                    {ambassadorLoading ? 'Submitting...' : 'Apply for Ambassador Access'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

