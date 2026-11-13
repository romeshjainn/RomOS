import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DocumentForm } from '../components/DocumentForm';
import { DOC_KINDS, useDocuments } from '../data';
import type { DocKind } from '../types';
import { usePersistReady } from '@/services/persist';

function AddDocumentPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const docs = useDocuments();
  const doc = id ? docs.find((d) => d.id === id) : undefined;
  if (id && !doc) return <Navigate to="/documents" replace />;
  const k = params.get('kind');
  return <DocumentForm doc={doc} initialKind={k && k in DOC_KINDS ? (k as DocKind) : undefined} onClose={() => navigate('/documents')} />;
}

export default function AddDocumentPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddDocumentPageForm />;
}
