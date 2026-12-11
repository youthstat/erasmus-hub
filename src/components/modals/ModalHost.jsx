import { useApp } from '../../context/AppContext.jsx';
import AdminAuthModal from './AdminAuthModal.jsx';
import MissionModal from './MissionModal.jsx';
import ThankYouModal from './ThankYouModal.jsx';
import AccountModal from './AccountModal.jsx';
import MissionEditorModal from './MissionEditorModal.jsx';
import UserEditorModal from './UserEditorModal.jsx';
import MissionsModal from './MissionsModal.jsx';
import NotificationsModal from './NotificationsModal.jsx';
import BroadcastModal from './BroadcastModal.jsx';
import WheelCustomizeModal from './WheelCustomizeModal.jsx';
import Participant360Modal from './Participant360Modal.jsx';

export default function ModalHost() {
  const { modal } = useApp();
  if (!modal) return null;
  switch (modal.type) {
    case 'auth': return <AdminAuthModal />;
    case 'mission': return <MissionModal mission={modal.mission} returnToList={modal.returnToList} />;
    case 'thanks': return <ThankYouModal info={modal.info} />;
    case 'account': return <AccountModal next={modal.next} />;
    case 'userEditor': return <UserEditorModal user={modal.user} />;
    case 'editor': return <MissionEditorModal mission={modal.mission} />;
    case 'missions': return <MissionsModal />;
    case 'notifications': return <NotificationsModal />;
    case 'broadcast': return <BroadcastModal />;
    case 'wheelSettings': return <WheelCustomizeModal />;
    case 'participant360': return <Participant360Modal userId={modal.userId} />;
    default: return null;
  }
}
