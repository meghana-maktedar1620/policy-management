import { UploadForm } from './components/UploadForm';
import { SearchForm } from './components/SearchForm';
import { AggregateSection } from './components/AggregateSection';
import { ScheduleForm } from './components/ScheduleForm';

export default function App() {
  return (
    <main>
      <header className="page-header">
        <h1>Policy management</h1>
        <p>Upload a workbook, search by username, and review policies per user.</p>
      </header>
      <UploadForm />
      <SearchForm />
      <AggregateSection />
      <ScheduleForm />
    </main>
  );
}
