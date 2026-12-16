import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, Users, X } from 'lucide-react';
import { StudentProfileCard } from '../components/cards/StudentProfileCard';
import { EmptyState, ErrorBanner } from '../components/ui/StateViews';
import { TECHNICAL_DOMAINS } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { Profile, TechnicalDomain } from '../types/campus';

export const CommunityPage: React.FC = () => {
  const {
    currentUser,
    profiles,
    connections,
    communities,
    sendConnectionRequest,
    respondToConnection,
    createCommunity,
    toggleCommunityMembership,
  } = useApp();

  const [tab, setTab] = useState<'peers' | 'connections' | 'communities'>('peers');
  const [domainFilter, setDomainFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Profile | null>(null);
  const [connectModalTarget, setConnectModalTarget] = useState<Profile | null>(null);
  const [connectMessage, setConnectMessage] = useState('');

  const [showCommunityForm, setShowCommunityForm] = useState(false);
  const [commName, setCommName] = useState('');
  const [commDomain, setCommDomain] = useState<TechnicalDomain>(TECHNICAL_DOMAINS[0]);
  const [commDesc, setCommDesc] = useState('');
  const [commError, setCommError] = useState<string | null>(null);

  const peers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (p.id === currentUser?.id) return false;
      if (domainFilter !== 'all' && !p.technicalDomains.includes(domainFilter as TechnicalDomain)) {
        return false;
      }
      if (q) {
        const hay = `${p.fullName} ${p.department} ${p.skills.join(' ')} ${p.technicalDomains.join(' ')} ${p.bio}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [profiles, currentUser, domainFilter, search]);

  const getConnectionFor = (otherId: string) =>
    connections.find(
      (c) =>
        (c.requesterId === currentUser?.id && c.recipientId === otherId) ||
        (c.recipientId === currentUser?.id && c.requesterId === otherId)
    );

  const incomingRequests = connections.filter(
    (c) => c.recipientId === currentUser?.id && c.status === 'pending'
  );
  const acceptedConnections = connections.filter(
    (c) =>
      c.status === 'accepted' &&
      (c.requesterId === currentUser?.id || c.recipientId === currentUser?.id)
  );

  const handleSendConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectModalTarget) return;
    const res = await sendConnectionRequest(
      connectModalTarget.id,
      connectMessage.trim() || 'Would love to connect on Campus Connect for projects and hackathons!'
    );
    if (res.ok) {
      setConnectModalTarget(null);
      setConnectMessage('');
    }
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommError(null);
    if (commName.trim().length < 3 || commDesc.trim().length < 10) {
      setCommError('Provide a community name and clear description.');
      return;
    }
    const res = await createCommunity({
      name: commName.trim(),
      domain: commDomain,
      description: commDesc.trim(),
    });
    if (!res.ok) {
      setCommError(res.error || 'Could not create community.');
      return;
    }
    setCommName('');
    setCommDesc('');
    setShowCommunityForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Student Community</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Discover engineering peers by technical domain and skills, build hackathon squads, and
            join interest circles.
          </p>
        </div>

        <div className="flex items-center rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('peers')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              tab === 'peers' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            Discover Peers ({peers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('connections')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              tab === 'connections' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            Connections ({acceptedConnections.length}
            {incomingRequests.length > 0 ? ` · ${incomingRequests.length} new` : ''})
          </button>
          <button
            type="button"
            onClick={() => setTab('communities')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              tab === 'communities' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            Interest Circles ({communities.length})
          </button>
        </div>
      </div>

      {tab === 'peers' && (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <select
              aria-label="Filter peers by technical domain"
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
            >
              <option value="all">All Technical Domains</option>
              {TECHNICAL_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, skill (PyTorch, React...)"
                className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {peers.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No matching student profiles"
              description="Try broadening your technical domain filter or search term."
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {peers.map((student) => (
                <StudentProfileCard
                  key={student.id}
                  student={student}
                  currentUserId={currentUser?.id}
                  connection={getConnectionFor(student.id)}
                  onConnect={(id) => {
                    const target = profiles.find((p) => p.id === id) ?? null;
                    setConnectModalTarget(target);
                  }}
                  onRespond={(connId, decision) => void respondToConnection(connId, decision)}
                  onViewProfile={setSelectedStudent}
                />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'connections' && (
        <div className="space-y-6">
          {incomingRequests.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-bold text-[#172554]">
                Pending Incoming Requests ({incomingRequests.length})
              </h2>
              <div className="mt-3 divide-y divide-slate-100">
                {incomingRequests.map((req) => {
                  const sender = profiles.find((p) => p.id === req.requesterId);
                  if (!sender) return null;
                  return (
                    <div
                      key={req.id}
                      className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0F172A]">{sender.fullName}</p>
                        <p className="text-xs text-[#64748B]">
                          {sender.department} · Sem {sender.semester}
                        </p>
                        {req.message && (
                          <p className="mt-1 text-xs text-[#0F172A]">{req.message}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void respondToConnection(req.id, 'accepted')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => void respondToConnection(req.id, 'rejected')}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#64748B]"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <h2 className="mb-3 font-display text-base font-bold text-[#172554]">
              Your Campus Connections ({acceptedConnections.length})
            </h2>
            {acceptedConnections.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No accepted connections yet"
                description="Browse peers by technical domain to start building your project network."
                action={
                  <button
                    type="button"
                    onClick={() => setTab('peers')}
                    className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Discover Peers
                  </button>
                }
              />
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {acceptedConnections.map((conn) => {
                  const otherId =
                    conn.requesterId === currentUser?.id ? conn.recipientId : conn.requesterId;
                  const peer = profiles.find((p) => p.id === otherId);
                  if (!peer) return null;
                  return (
                    <StudentProfileCard
                      key={conn.id}
                      student={peer}
                      currentUserId={currentUser?.id}
                      connection={conn}
                      onConnect={() => {}}
                      onViewProfile={setSelectedStudent}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'communities' && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowCommunityForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              {showCommunityForm ? 'Close Form' : 'Create Interest Community'}
            </button>
          </div>

          {showCommunityForm && (
            <form
              onSubmit={handleCreateCommunity}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <h2 className="font-display text-base font-bold text-[#172554]">
                Launch an Interest Circle
              </h2>
              {commError && <ErrorBanner message={commError} onDismiss={() => setCommError(null)} />}
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  value={commName}
                  onChange={(e) => setCommName(e.target.value)}
                  placeholder="Community Name (e.g., Rust Systems Guild)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={commDomain}
                  onChange={(e) => setCommDomain(e.target.value as TechnicalDomain)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {TECHNICAL_DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                value={commDesc}
                onChange={(e) => setCommDesc(e.target.value)}
                placeholder="Describe goals, weekly meetups, or project themes..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white"
                >
                  Create Community
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {communities.map((comm) => {
              const isMember = currentUser ? comm.memberIds.includes(currentUser.id) : false;
              return (
                <article
                  key={comm.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <p className="text-xs font-medium text-[#2563EB]">{comm.domain}</p>
                    <h3 className="mt-1 font-display text-base font-semibold text-[#0F172A]">
                      {comm.name}
                    </h3>
                    <p className="mt-2 text-sm text-[#64748B]">{comm.description}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                    <span className="font-mono text-[#64748B] tabular-nums">
                      {comm.memberIds.length} member{comm.memberIds.length === 1 ? '' : 's'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleCommunityMembership(comm.id)}
                      className={`rounded-lg px-3.5 py-1.5 font-semibold ${
                        isMember
                          ? 'border border-slate-200 text-[#64748B] hover:bg-slate-50'
                          : 'bg-[#2563EB] text-white hover:bg-blue-700'
                      }`}
                    >
                      {isMember ? 'Joined' : 'Join Circle'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Connect Message Modal */}
      {connectModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4">
          <form
            onSubmit={handleSendConnection}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#172554]">
                  Connect with {connectModalTarget.fullName}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {connectModalTarget.department} · Sem {connectModalTarget.semester}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConnectModalTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <textarea
              rows={3}
              value={connectMessage}
              onChange={(e) => setConnectMessage(e.target.value)}
              placeholder="Introduce yourself or mention a hackathon/project idea..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConnectModalTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
              >
                Send Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Peer Profile Detail Modal (Private email hidden unless connected) */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#172554]">
                  {selectedStudent.fullName}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {selectedStudent.department} · Semester {selectedStudent.semester}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-[#64748B]">{selectedStudent.bio}</p>

            <div className="space-y-2 text-xs">
              <p>
                <strong className="text-[#0F172A]">Technical Domains:</strong>{' '}
                {selectedStudent.technicalDomains.join(', ') || 'None specified'}
              </p>
              <p>
                <strong className="text-[#0F172A]">Skills:</strong>{' '}
                {selectedStudent.skills.join(', ') || 'None specified'}
              </p>
              <p>
                <strong className="text-[#0F172A]">Expertise:</strong>{' '}
                {selectedStudent.expertise.join(', ') || 'Student learner'}
              </p>
              {getConnectionFor(selectedStudent.id)?.status === 'accepted' ? (
                <p className="text-[#16A34A]">
                  <strong>Connected Email:</strong> {selectedStudent.email}
                </p>
              ) : (
                <p className="text-[#64748B]">
                  College email stays private until a connection request is accepted.
                </p>
              )}
            </div>

            {selectedStudent.projects.length > 0 && (
              <div className="border-t border-slate-100 pt-4 space-y-2.5">
                <h3 className="font-display text-sm font-semibold text-[#172554]">Projects</h3>
                {selectedStudent.projects.map((proj) => (
                  <div key={proj.id} className="rounded-lg bg-[#F8FAFC] p-3 text-xs">
                    <p className="font-semibold text-[#0F172A]">{proj.title}</p>
                    <p className="mt-1 text-[#64748B]">{proj.summary}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#2563EB]">
                      {proj.techStack.join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
