export interface AuthStatus {
  initialized: boolean;
  envConfigured: boolean;
}

export interface StudentRow {
  id: string;
  name: string;
  scores: string[];
}

export interface StudentsData {
  columns: string[];
  rows: StudentRow[];
}

export interface ArchiveItem {
  id: string;
  title: string;
  category: string;
  createdAt: string;
  imageDataUrl: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  date: string;
  category: string;
  pinned: boolean;
  updatedAt: string;
}

export interface WorkspaceLinks {
  trackingUrl: string;
  archiveUrl: string;
  gamesUrl: string;
}

export interface WorkspaceData {
  username: string;
  links: WorkspaceLinks;
  students: StudentsData;
  archive: ArchiveItem[];
  notes: NoteItem[];
}
