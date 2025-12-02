import React from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  getAuthUrl,
  fetchBases,
  fetchTables,
  fetchFields,
  createForm,
  listForms,
  getForm,
  submitForm,
  fetchResponses,
} from './api';
import { shouldShowQuestion } from './utils/conditionalLogic';

function Layout({ children, right }) {
  return (
    <>
      <header className="nav">
        <div className="brand">
          <div className="brand-badge" />
          <div>
            <div className="brand-text-main">Airtable Forms</div>
            <div className="brand-text-sub">Conditional forms synced to your base</div>
          </div>
        </div>
        <nav className="nav-links">
          <Link className="nav-link" to="/">
            Overview
          </Link>
          <Link className="nav-link nav-link--primary" to="/forms/new">
            + New form
          </Link>
        </nav>
      </header>
      <div className="grid">
        <div>{children}</div>
        {right && <div>{right}</div>}
      </div>
    </>
  );
}

function Home() {
  const [forms, setForms] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const handleLogin = () => {
    window.location.href = getAuthUrl();
  };

  React.useEffect(() => {
    setLoading(true);
    listForms()
      .then(setForms)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const right = (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">Recent responses</div>
          <div className="card-subtitle">Quick glance at what’s coming in</div>
        </div>
        <span className="pill-count">{forms.length} forms</span>
      </div>
      <div className="helper">
        Select a form on the left to see its responses table with status badges and compact JSON
        previews.
      </div>
    </div>
  );

  return (
    <Layout right={right}>
      <section className="hero-card">
        <div className="hero-kicker">
          <span className="badge-soft">Live sync</span> Airtable ↔ custom forms
        </div>
        <h1 className="hero-title">
          Craft dynamic <span className="hero-highlight">Airtable-powered forms</span> in minutes.
        </h1>
        <p className="hero-subtitle">
          Authenticate with Airtable, pick any base + table, and instantly spin up a conditional
          form that writes back to your records and your own database.
        </p>
        <div className="hero-actions">
          <button className="btn btn-primary" onClick={handleLogin}>
            Log in with Airtable
          </button>
          <button className="btn btn-ghost" onClick={handleLogin}>
            Preview with my workspace →
          </button>
        </div>
      </section>

      <div style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Your forms</div>
            <div className="card-subtitle">
              Pick a form to open the live viewer or jump straight to responses.
            </div>
          </div>
        </div>
        <div className="card">
          {loading && <div className="helper">Loading forms…</div>}
          {error && <div className="error">{error}</div>}
          {!loading && forms.length === 0 && !error && (
            <div className="helper">You haven’t created a form yet. Start with “+ New form”.</div>
          )}
          {forms.length > 0 && (
            <table className="table">
              <thead>
                <tr>
                  <th>Form</th>
                  <th>Base</th>
                  <th>Table</th>
                  <th style={{ width: 120 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {forms.map((f) => (
                  <tr key={f._id}>
                    <td>{f.name}</td>
                    <td>{f.airtableBaseId}</td>
                    <td>{f.airtableTableId}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link className="badge-soft" to={`/form/${f._id}`}>
                          Open form
                        </Link>
                        <Link className="badge-soft" to={`/forms/${f._id}/responses`}>
                          Responses
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Layout>
  );
}

function NewForm() {
  const [bases, setBases] = React.useState([]);
  const [tables, setTables] = React.useState([]);
  const [fields, setFields] = React.useState([]);
  const [selectedBase, setSelectedBase] = React.useState('');
  const [selectedTable, setSelectedTable] = React.useState('');
  const [selectedFields, setSelectedFields] = React.useState([]);
  const [name, setName] = React.useState('');
  const [error, setError] = React.useState('');
  const navigate = useNavigate();

  React.useEffect(() => {
    fetchBases()
      .then((data) => setBases(data.bases || data.data || []))
      .catch((e) => setError(e.message));
  }, []);

  React.useEffect(() => {
    if (!selectedBase) return;
    fetchTables(selectedBase)
      .then((data) => setTables(data.tables || []))
      .catch((e) => setError(e.message));
  }, [selectedBase]);

  React.useEffect(() => {
    if (!selectedBase || !selectedTable) return;
    fetchFields(selectedBase, selectedTable)
      .then((data) => setFields(data.fields || []))
      .catch((e) => setError(e.message));
  }, [selectedBase, selectedTable]);

  const toggleField = (field) => {
    setSelectedFields((prev) => {
      const exists = prev.find((f) => f.id === field.id);
      if (exists) {
        return prev.filter((f) => f.id !== field.id);
      }
      return [...prev, field];
    });
  };

  const handleCreate = async () => {
    try {
      if (!name || !selectedBase || !selectedTable || selectedFields.length === 0) {
        setError('Please provide name, base, table, and at least one field');
        return;
      }
      const questions = selectedFields.map((f) => ({
        questionKey: f.id,
        airtableFieldId: f.id,
        label: f.name,
        type:
          f.type === 'singleLineText'
            ? 'shortText'
            : f.type === 'multilineText'
              ? 'longText'
              : f.type === 'singleSelect'
                ? 'singleSelect'
                : f.type === 'multipleSelects'
                  ? 'multiSelect'
                  : 'attachment',
        required: false,
        options: (f.options && f.options.choices?.map((c) => c.name)) || [],
        conditionalRules: null,
      }));

      const form = await createForm({
        name,
        airtableBaseId: selectedBase,
        airtableTableId: selectedTable,
        questions,
      });
      navigate(`/form/${form._id}`);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Layout
      right={
        <div className="stat-card">
          <div className="stat-label">Tips</div>
          <div className="stat-value">
            Use a table that already has single/multi select fields to see conditional logic shine.
            You’ll configure visibility rules in the form schema stored in MongoDB.
          </div>
        </div>
      }
    >
      <section className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Create a new form</div>
            <div className="card-subtitle">
              Pick a base &amp; table, then choose which Airtable fields become questions.
            </div>
          </div>
        </div>

        {error && <div className="error">{error}</div>}

        <div className="form-grid" style={{ marginTop: 10 }}>
          <div className="form-field">
            <div className="form-label">
              Form name <span className="required">*</span>
            </div>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Hiring pipeline – engineering candidates"
            />
          </div>

          <div className="form-field">
            <div className="form-label">
              Airtable base <span className="required">*</span>
            </div>
            <select
              className="select"
              value={selectedBase}
              onChange={(e) => setSelectedBase(e.target.value)}
            >
              <option value="">Select base…</option>
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <div className="form-label">
              Airtable table <span className="required">*</span>
            </div>
            <select
              className="select"
              value={selectedTable}
              onChange={(e) => setSelectedTable(e.target.value)}
            >
              <option value="">Select table…</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <div className="form-label">Questions</div>
          <div className="helper">
            Toggle the fields you want to include. Type and select options come directly from
            Airtable.
          </div>
          <div className="field-grid">
            {fields.map((f) => {
              const active = !!selectedFields.find((sf) => sf.id === f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`field-chip ${active ? 'field-chip--active' : ''}`}
                  onClick={() => toggleField(f)}
                >
                  <span>{f.name}</span>
                  <span style={{ fontSize: 10, opacity: 0.7 }}>{f.type}</span>
                </button>
              );
            })}
            {fields.length === 0 && (
              <div className="helper">Select a base and table to load supported fields.</div>
            )}
          </div>
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary" type="button" onClick={handleCreate}>
            Create form
          </button>
        </div>
      </section>
    </Layout>
  );
}

function FormViewer() {
  const { formId } = useParams();
  const [form, setForm] = React.useState(null);
  const [answers, setAnswers] = React.useState({});
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState('');

  React.useEffect(() => {
    getForm(formId)
      .then(setForm)
      .catch((e) => setError(e.message));
  }, [formId]);

  const handleChange = (q, value) => {
    setAnswers((prev) => ({ ...prev, [q.questionKey]: value }));
  };

  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      setError('');
      await submitForm(formId, answers);
      setSuccess('Submitted!');
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!form) {
    return (
      <Layout>
        <section className="card">
          <div className="card-title">Loading form…</div>
          {error && <div className="error">{error}</div>}
        </section>
      </Layout>
    );
  }

  return (
    <Layout
      right={
        <div className="stat-card">
          <div className="stat-label">Form details</div>
          <div className="stat-value">
            <div>{form.questions.length} questions</div>
            <div className="helper" style={{ marginTop: 6 }}>
              Conditional visibility is evaluated client-side with a pure function so you can reuse
              it in tests and server logic.
            </div>
          </div>
        </div>
      }
    >
      <section className="card">
        <div className="card-header">
          <div>
            <div className="card-title">{form.name}</div>
            <div className="card-subtitle">
              Fill out the form. Only questions whose rules match your previous answers will show.
            </div>
          </div>
        </div>
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}
        <div className="form-grid" style={{ marginTop: 8 }}>
        {form.questions.map((q) => {
          if (!shouldShowQuestion(q.conditionalRules, answers)) {
            return null;
          }
          const value = answers[q.questionKey] ?? (q.type === 'multiSelect' ? [] : '');

          if (q.type === 'shortText' || q.type === 'longText') {
            const isLong = q.type === 'longText';
            return (
              <div key={q.questionKey} className="form-field">
                <div className="form-label">
                  {q.label} {q.required && <span className="required">*</span>}
                </div>
                {isLong ? (
                  <textarea
                    className="textarea"
                    value={value}
                    onChange={(e) => handleChange(q, e.target.value)}
                    rows={4}
                  />
                ) : (
                  <input
                    className="input"
                    value={value}
                    onChange={(e) => handleChange(q, e.target.value)}
                  />
                )}
              </div>
            );
          }

          if (q.type === 'singleSelect') {
            return (
              <div key={q.questionKey} className="form-field">
                <div className="form-label">
                  {q.label} {q.required && <span className="required">*</span>}
                </div>
                <select
                  className="select"
                  value={value || ''}
                  onChange={(e) => handleChange(q, e.target.value)}
                >
                  <option value="">Select...</option>
                  {q.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            );
          }

          if (q.type === 'multiSelect') {
            const current = Array.isArray(value) ? value : [];
            const toggle = (opt) => {
              if (current.includes(opt)) {
                handleChange(
                  q,
                  current.filter((v) => v !== opt),
                );
              } else {
                handleChange(q, [...current, opt]);
              }
            };
            return (
              <div key={q.questionKey} className="form-field">
                <div className="form-label">
                  {q.label} {q.required && <span className="required">*</span>}
                </div>
                {q.options.map((opt) => (
                  <label key={opt} style={{ marginRight: '0.5rem', fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={current.includes(opt)}
                      onChange={() => toggle(opt)}
                    />{' '}
                    {opt}
                  </label>
                ))}
              </div>
            );
          }

          if (q.type === 'attachment') {
            // For simplicity we collect a URL; real file upload would require an upload flow.
            return (
              <div key={q.questionKey} className="form-field">
                <div className="form-label">
                  {q.label} (URL) {q.required && <span className="required">*</span>}
                </div>
                <input
                  className="input"
                  value={value}
                  onChange={(e) => handleChange(q, e.target.value)}
                  placeholder="https://..."
                />
              </div>
            );
          }

          return null;
        })}
        </div>
        <div style={{ marginTop: 18 }}>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
            Submit response
          </button>
        </div>
      </section>
    </Layout>
  );
}

function ResponsesList() {
  const { formId } = useParams();
  const [responses, setResponses] = React.useState([]);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    fetchResponses(formId)
      .then(setResponses)
      .catch((e) => setError(e.message));
  }, [formId]);

  return (
    <Layout>
      <section className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Responses</div>
            <div className="card-subtitle">
              Every submission is stored in MongoDB and linked to the Airtable record id.
            </div>
          </div>
        </div>

        {error && <div className="error">{error}</div>}

        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Created</th>
              <th>Status</th>
              <th>Preview</th>
            </tr>
          </thead>
          <tbody>
            {responses.map((r) => {
              const statusClass =
                r.status === 'deletedInAirtable'
                  ? 'status-chip status-chip--deleted'
                  : r.status === 'updated'
                    ? 'status-chip status-chip--updated'
                    : 'status-chip status-chip--active';
              const json = JSON.stringify(r.answers);
              return (
                <tr key={r._id}>
                  <td>{r._id}</td>
                  <td>{new Date(r.createdAt).toLocaleString()}</td>
                  <td>
                    <span className={statusClass}>{r.status}</span>
                  </td>
                  <td>
                    <code style={{ fontSize: '0.7rem' }}>
                      {json.slice(0, 80)}
                      {json.length > 80 ? '…' : ''}
                    </code>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/forms/new" element={<NewForm />} />
      <Route path="/form/:formId" element={<FormViewer />} />
      <Route path="/forms/:formId/responses" element={<ResponsesList />} />
    </Routes>
  );
}


