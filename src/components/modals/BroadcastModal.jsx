import ModalShell from './ModalShell.jsx';
import AnnouncementsAdminPanel from '../admin/AnnouncementsAdminPanel.jsx';
import { useApp } from '../../context/AppContext.jsx';

export default function BroadcastModal() {
  const { closeModal, isAdmin } = useApp();
  if (!isAdmin) return null;
  return (
    <ModalShell title="📢 Message all participants" onClose={closeModal} maxW="max-w-xl">
      <AnnouncementsAdminPanel />
    </ModalShell>
  );
}
