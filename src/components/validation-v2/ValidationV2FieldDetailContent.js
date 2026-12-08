'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { getValidationV2FieldDataSummary } from '@/lib/validation-v2/fieldData';
import { buildValidationV2FieldDataPresentation } from '@/lib/validation-v2/fieldDataPresentation';
import { getNobbItemHref } from '@/lib/validation-v2/nobbLink';
import { composeFieldRulePresentation } from '@/lib/validation-v2/registry/fieldInformation';
import {
  buildFieldDiagnosticsForRules,
  getValidationV2DependencyPresentation,
  getValidationV2DiagnosticPresentation,
  getValidationV2CoveragePresentation,
  renderValidationV2DiagnosticBreakdown,
  renderValidationV2ResultHeading,
  ValidationV2DiagnosticState,
} from '@/lib/validation-v2/diagnostics';

const MISSING_INFORMATION = 'Ikke dokumentert i kontrollert kildemateriale';
const TABS = Object.freeze({ RESULT: 'result', RULE: 'rule' });

function InformationRow({ label, children }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,35%)_1fr] gap-2 border-b border-gmi-border py-1.5 text-gmi-compact last:border-0">
      <dt className="text-gmi-text-subtle">{label}</dt>
      <dd className="min-w-0 break-words text-gmi-text">{children}</dd>
    </div>
  );
}

function RuleSection({ title, children }) {
  return <section className="space-y-1.5"><h3 className="text-gmi-heading-sm font-semibold text-gmi-navy">{title}</h3>{children}</section>;
}

function statusLabel(status) {
  return status === 'Pass' ? 'OK' : status;
}

function StatusGuidance({ rows }) {
  const styles = {
    Feil: 'error',
    Sjekk: 'warning',
    Pass: 'success',
  };
  return <div className="space-y-1.5">{rows.map((row) => <div key={row.status} data-validation-tone={styles[row.status]} className="gmi-validation-panel rounded-lg border px-2.5 py-2 text-gmi-compact"><span className="font-semibold">{statusLabel(row.status)}</span><span className="ml-2 text-gmi-text">{row.text}</span></div>)}</div>;
}

const VALUE_COLUMN_LABELS = {
  code: 'Kode', meaning: 'Betydning', shortMeaning: 'Kort beskrivelse',
  longMeaning: 'Lang beskrivelse', tema: 'Gjelder for tema',
};

function SourceValueTable({ columns, rows, source, compactType = false }) {
  const visibleColumns = [...columns, ...(rows.some((row) => row.validator) ? ['validator'] : [])];
  const tableClass = 'min-w-full text-gmi-compact';
  const wrapperClass = compactType
    ? 'relative max-w-full overflow-x-auto overflow-y-clip rounded-lg border border-gmi-border'
    : 'max-w-full overflow-x-auto overflow-y-clip rounded-lg border border-gmi-border';
  return <><div className={wrapperClass}><table className={tableClass}><thead className={`${compactType ? 'sticky top-0 z-10 ' : ''}bg-gmi-surface-soft text-left text-gmi-caption text-gmi-text-subtle`}><tr>{visibleColumns.map((column) => <th key={column} className={`px-2 ${compactType ? 'py-1' : 'py-1.5'} ${compactType && column === 'tema' ? 'w-32' : ''}`}>{column === 'validator' ? 'Vurdering' : VALUE_COLUMN_LABELS[column]}</th>)}</tr></thead><tbody className="divide-y divide-gmi-border bg-gmi-surface">{rows.map((row) => <tr key={row.code}>{visibleColumns.map((column) => <td key={column} className={`px-2 ${compactType ? 'py-1' : 'py-1.5'} align-top ${column === 'code' ? 'font-mono font-semibold text-gmi-navy' : column === 'validator' ? 'font-medium text-[color:var(--gmi-validation-warning-text)]' : 'whitespace-pre-line break-words text-gmi-text'} ${compactType && column === 'code' ? 'whitespace-nowrap' : ''}`}>{row[column] || ''}</td>)}</tr>)}</tbody></table></div>{source && <p className="mt-1 text-gmi-caption text-gmi-text-subtle">Kilde: {source.document}, {source.section}{source.page ? `, side ${source.page}` : ''}</p>}</>;
}

function ModernRulePanel({ field, rule }) {
  const presentation = composeFieldRulePresentation({ field, rule });
  const applicability = presentation.applicabilityGuidance;
  return (
    <div className="space-y-5">
      {presentation.summary && <RuleSection title="Kort forklart"><p className="text-gmi-compact leading-5 text-gmi-text">{presentation.summary}</p></RuleSection>}
      {presentation.evaluationGuidance.length > 0 && <RuleSection title="Hvordan vurderes feltet?"><StatusGuidance rows={presentation.evaluationGuidance} /></RuleSection>}
      {applicability && <RuleSection title="Når er feltet aktuelt?"><p className="text-gmi-compact leading-5 text-gmi-text">{applicability.text}</p>{applicability.values && <div className="flex flex-wrap gap-1.5 pt-1">{applicability.values.map((value) => <code key={value} className="rounded bg-gmi-surface-soft px-1.5 py-0.5 text-gmi-caption text-gmi-text">{value}</code>)}</div>}</RuleSection>}
      {presentation.compatibility && <RuleSection title="Type passer til Tema"><p className="text-gmi-compact leading-5 text-gmi-text">Type vurderes mot Tema. Tabellen viser de godkjente kombinasjonene.</p><div className="max-w-full overflow-x-auto overflow-y-clip rounded-lg border border-gmi-border"><table className="min-w-full text-gmi-compact"><tbody className="divide-y divide-gmi-border bg-gmi-surface">{Object.entries(presentation.compatibility.byType).map(([type, relationship]) => <tr key={type}><td className="px-2 py-1.5 font-mono font-semibold text-gmi-navy">{type}</td><td className="px-2 py-1.5 text-gmi-text-muted">{relationship.temaValues.join(', ')}</td></tr>)}</tbody></table></div></RuleSection>}
      {presentation.allowedValues && <RuleSection title={presentation.allowedValues.heading}><SourceValueTable columns={presentation.allowedValues.columns} rows={presentation.allowedValues.rows} source={presentation.allowedValues.source} compactType={field.canonicalFieldId === 'type'} />{presentation.allowedValues.validatorCodesMatch === false && <p className="text-gmi-caption text-[color:var(--gmi-validation-warning-text)]">Kildetabellen samsvarer ikke med aktive validatorverdier.</p>}{presentation.allowedValues.groups?.map((group) => <div key={group.heading} className="space-y-1.5 pt-2"><h4 className="text-gmi-compact font-semibold text-gmi-text">{group.heading}</h4><SourceValueTable columns={group.columns} rows={group.rows} source={group.source} /></div>)}</RuleSection>}
      {presentation.source && <RuleSection title="Kilde"><ul className="space-y-1 text-gmi-compact text-gmi-text-muted">{presentation.source.map((source) => <li key={`${source.title}-${source.pages}`}>{source.title}{source.pages ? `, side ${source.pages}` : ''}{source.version ? ` (${source.version})` : ''}</li>)}</ul></RuleSection>}
      {presentation.technicalDetails.length > 0 && <details className="border-t border-gmi-border pt-3"><summary className="cursor-pointer text-gmi-heading-sm font-semibold text-gmi-text focus:outline-none focus-visible:ring-2 focus-visible:ring-gmi-interactive">Tekniske detaljer</summary><dl className="mt-2">{presentation.technicalDetails.map((detail) => <InformationRow key={detail.label} label={detail.label}>{detail.code ? <code>{detail.value}</code> : detail.value}</InformationRow>)}</dl></details>}
    </div>
  );
}

function OpenObjectsButton({ diagnostic, summary, onOpenObjects }) {
  if (!diagnostic.hasCompleteExactObjectRefs || !diagnostic.exactObjectRefs?.length || !onOpenObjects) return null;
  return (
    <button
      type="button"
      onClick={() => onOpenObjects(diagnostic)}
      aria-label={`Vis ${diagnostic.exactObjectRefs.length} objekter i tabell: ${summary}`}
      className="gmi-compact-button -mt-0.5 shrink-0 border border-gmi-border-strong bg-gmi-surface px-1.5 py-0.5 text-gmi-caption font-semibold text-gmi-interactive shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-gmi-interactive"
    >
      Vis {diagnostic.exactObjectRefs.length} {diagnostic.exactObjectRefs.length === 1 ? 'objekt' : 'objekter'}
    </button>
  );
}

function DiagnosticBlock({ diagnostic, onOpenObjects }) {
  const isFail = diagnostic.state === ValidationV2DiagnosticState.FAIL;
  const presentation = getValidationV2DiagnosticPresentation(diagnostic);
  return (
    <section data-validation-tone={isFail ? 'error' : 'warning'} className="gmi-validation-panel rounded-lg border px-2 py-1.5">
      <div className="flex items-start justify-between gap-2">
      <div className="gmi-validation-accent text-gmi-caption font-bold uppercase tracking-wide">
        {isFail ? 'Feil' : 'Sjekk'} · {diagnostic.count} {diagnostic.count === 1 ? 'objekt' : 'objekter'}
      </div>
      <OpenObjectsButton diagnostic={diagnostic} summary={presentation.summary} onOpenObjects={onOpenObjects} />
      </div>
      <p className="mt-0.5 text-gmi-compact leading-4 text-gmi-text">{presentation.summary}</p>
      {presentation.detailLines.map((line) => <p key={line} className="mt-0.5 text-gmi-caption leading-4 text-gmi-text">{line}</p>)}
      {presentation.guidance && <p className="mt-1 text-gmi-caption leading-4 text-gmi-text-muted">{presentation.guidance}</p>}
      {renderValidationV2DiagnosticBreakdown(diagnostic) && (
        <p className="mt-0.5 text-gmi-caption font-medium text-gmi-text-muted">{renderValidationV2DiagnosticBreakdown(diagnostic)}</p>
      )}
    </section>
  );
}

function CoverageSummary({ coverage, field }) {
  const view = getValidationV2CoveragePresentation({ coverage, field });
  if (!view) return null;
  return (
    <section className="rounded-lg border border-gmi-border bg-gmi-surface-soft px-2.5 py-2" aria-label="Dekning">
      <div className="text-gmi-heading-sm font-semibold text-gmi-navy">{view.main}</div>
      <div className="mt-0.5 text-gmi-caption text-gmi-text-muted">{view.secondary}</div>
    </section>
  );
}

function ContextQualifier({ qualifier, status }) {
  const [clickedOpen, setClickedOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const tooltipId = useId();
  const open = clickedOpen || hovered || focused;
  if (!qualifier) return null;
  return (
    <span className="relative mt-0.5 flex items-center gap-1 text-gmi-caption font-normal text-gmi-text-muted">
      <span className="whitespace-nowrap">{qualifier.label}</span>
      <button
        type="button"
        aria-label={`Forklaring på hvorfor raden er ${status}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={() => setClickedOpen((value) => !value)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(event) => event.key === 'Escape' && setClickedOpen(false)}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-gmi-border-strong text-gmi-caption font-bold text-gmi-text-muted hover:bg-gmi-surface-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-gmi-interactive"
      >i</button>
      {open && <span id={tooltipId} role="tooltip" className="absolute left-0 top-full z-30 mt-1 w-72 min-w-[min(16rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] whitespace-normal break-normal [overflow-wrap:normal] hyphens-none rounded-lg bg-gmi-ink px-2.5 py-2 text-gmi-caption font-normal leading-4 text-gmi-text-on-dark shadow-lg">{qualifier.explanation}</span>}
    </span>
  );
}

function DiagnosticResultPanel({ summary, diagnostics, isLoading, error, onRetry, field, onOpenObjects }) {
  if (isLoading) return <p className="py-6 text-center text-gmi-compact text-gmi-text-subtle">Laster resultat ...</p>;
  if (error) {
    return (
      <div data-validation-tone="error" className="gmi-validation-panel space-y-2 rounded-lg border p-4 text-gmi-compact">
        <p>Resultatinformasjon kunne ikke hentes.</p>
        <button type="button" onClick={onRetry} className="gmi-compact-button gmi-focus-ring border border-[color:var(--validation-border)] px-2 py-1 font-medium text-[color:var(--validation-text)]">Prøv igjen</button>
      </div>
    );
  }
  const model = diagnostics || { diagnostics: [], unresolved: [], counts: {} };
  const objectCount = summary?.objectCount || model.counts?.pass + model.counts?.check + model.counts?.fail || 0;
  const distribution = buildValidationV2FieldDataPresentation(summary);
  const details = summary ? (
    <details className="rounded-lg border border-gmi-border bg-gmi-surface">
      <summary className="cursor-pointer px-2.5 py-2 text-gmi-compact font-semibold text-gmi-text focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gmi-interactive">Detaljer</summary>
      <div className="space-y-3 border-t border-gmi-border px-2.5 py-2">
        <dl>
          <InformationRow label="Kildekolonne"><code>{summary.sourceColumn || (summary.sourceColumns?.length ? `Flere: ${summary.sourceColumns.join(', ')}` : MISSING_INFORMATION)}</code></InformationRow>
          <InformationRow label="Objekter">{summary.objectCount}</InformationRow>
          <InformationRow label="Med verdi">{summary.withValueCount}</InformationRow>
          <InformationRow label="Mangler">{summary.missingCount}</InformationRow>
          {summary.unresolvedCount > 0 && <InformationRow label="Uavklart">{summary.unresolvedCount}</InformationRow>}
          <InformationRow label="Unike leverte verdier">{summary.uniqueValueCount}</InformationRow>
        </dl>
        {distribution?.rows.length > 0 && (
          <div className="max-h-72 overflow-auto rounded-lg border border-gmi-border" aria-label="Fordeling av leverte feltverdier">
            <table className="min-w-full divide-y divide-gmi-border text-gmi-compact">
              <thead className="sticky top-0 bg-gmi-surface-soft text-left text-gmi-caption uppercase tracking-wide text-gmi-text-subtle">
                {/* V02 (2026-12-03): headings, counts and results stay on one line; values wrap only between words. */}
                <tr className="whitespace-nowrap">
                  <th className="px-2 py-1.5">Levert verdi</th>
                  {distribution.hasMeaning && <th className="px-2 py-1.5">Betydning</th>}
                  <th className="px-2 py-1.5 text-right">Antall</th><th className="px-2 py-1.5 text-right">Andel</th><th className="px-2 py-1.5">Resultat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gmi-border bg-gmi-surface">
                {distribution.rows.map((row) => (
                  <tr key={row.key} className={row.style.row}>
                    <td className="min-w-24 max-w-48 break-words px-2 py-1.5 align-top font-medium text-gmi-navy">
                      {getNobbItemHref(summary.canonicalFieldId, row.deliveredValue) ? <a className="text-gmi-interactive underline hover:text-gmi-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-gmi-interactive" href={getNobbItemHref(summary.canonicalFieldId, row.deliveredValue)} target="_blank" rel="noreferrer">{row.deliveredValue}</a> : row.deliveredValue}
                      <ContextQualifier qualifier={row.qualifier} status={statusLabel(row.status)} />
                      {row.interpretedValue !== row.deliveredValue && !row.isMissing && !row.isUnresolved && <details className="mt-0.5 text-gmi-caption font-normal text-gmi-text-subtle"><summary className="cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-gmi-interactive">Tolket verdi</summary><code className="break-all">{row.interpretedValue}</code></details>}
                    </td>
                    {distribution.hasMeaning && <td className="min-w-28 max-w-64 px-2 py-1.5 align-top text-gmi-text">
                      {row.meaning || '—'}
                      {row.longMeaning && row.longMeaning !== row.meaning && <details className="mt-0.5 text-gmi-caption text-gmi-text-subtle"><summary className="cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-gmi-interactive">Mer beskrivelse</summary><p className="whitespace-pre-line pt-1">{row.longMeaning}</p></details>}
                    </td>}
                    <td className="whitespace-nowrap px-2 py-1.5 text-right align-top font-mono text-gmi-text">{row.count}</td><td className="whitespace-nowrap px-2 py-1.5 text-right align-top font-mono text-gmi-text-subtle">{row.share.toFixed(1)}%</td>
                    <td className={`whitespace-nowrap px-2 py-1.5 align-top ${row.style.text}`}>{statusLabel(row.status) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {summary.omittedRowCount > 0 && <p className="text-gmi-caption text-gmi-text-subtle">Viser {summary.maxVisibleRows} av {summary.uniqueValueCount} unike verdier</p>}
      </div>
    </details>
  ) : null;
  return (
    <div className="space-y-3">
      <h3 className="text-gmi-heading-sm font-semibold text-gmi-navy">{renderValidationV2ResultHeading({ field, ...model })}</h3>
      <CoverageSummary coverage={model.coverage} field={field} />
      {model.diagnostics.map((diagnostic) => <DiagnosticBlock key={diagnostic.diagnosticId} diagnostic={diagnostic} onOpenObjects={onOpenObjects} />)}
      {model.unresolved.map((note) => {
        const presentation = getValidationV2DependencyPresentation(note);
        return (
          <section key={note.diagnosticId} data-dependency-note={note.dependency} data-validation-tone="warning" className="gmi-validation-panel rounded-lg border px-2 py-1.5 text-gmi-text">
            <div className="flex items-start justify-between gap-2">
              <div className="gmi-validation-accent text-gmi-caption font-bold uppercase tracking-wide">
                Sjekk · {note.count} {note.count === 1 ? 'objekt' : 'objekter'}
              </div>
              <OpenObjectsButton diagnostic={note} summary={presentation.summary} onOpenObjects={onOpenObjects} />
            </div>
            <p className="mt-0.5 text-gmi-compact leading-4 text-gmi-text">{presentation.summary}</p>
            {presentation.detailLines.map((line) => <p key={line} className="mt-1 text-gmi-caption leading-4">{line}</p>)}
            {presentation.guidance && <p className="mt-2 text-gmi-caption leading-4">{presentation.guidance}</p>}
          </section>
        );
      })}
      {!model.diagnostics.length && !model.unresolved.length && objectCount === 0 && <p className="text-gmi-compact text-gmi-text-muted">Ingen objekter i valgt geometri.</p>}
      {details}
    </div>
  );
}

export function useValidationV2FieldDetailModel({
  field,
  rule,
  rules,
  geometryScope,
  layerId,
  dataset,
  result,
}) {
  const fieldDataEnabled = rule?.fieldDataEnabled !== false;
  const [fieldDataRetry, setFieldDataRetry] = useState(0);
  const fieldDataState = useMemo(() => {
    if (!field || !rule || !fieldDataEnabled) {
      return { loading: false, summary: null, error: null };
    }
    try {
      const summary = getValidationV2FieldDataSummary({
        layerId,
        dataset,
        result,
        geometryScope,
        canonicalFieldId: field.canonicalFieldId,
        rule,
      });
      return { loading: false, summary, error: null };
    } catch {
      return { loading: false, summary: null, error: true };
    }
  }, [
    field,
    rule,
    fieldDataEnabled,
    layerId,
    dataset,
    result,
    geometryScope,
    fieldDataRetry,
  ]);
  const diagnostics = useMemo(() => buildFieldDiagnosticsForRules({
    result, rules: rules?.length ? rules : [rule], field, geometryScope, summary: fieldDataState.summary,
  }), [result, rule, rules, field, geometryScope, fieldDataState.summary]);

  const retryFieldData = () => setFieldDataRetry((retry) => retry + 1);
  return { fieldDataState, diagnostics, retryFieldData };
}

export function ValidationV2FieldDetailContent({
  field,
  rule,
  rules,
  geometryScope,
  layerId,
  dataset,
  result,
  activeTab,
  onTabChange,
  onOpenObjects,
  compactTopArea = false,
}) {
  const tabRefs = useRef({});
  const { fieldDataState, diagnostics, retryFieldData } = useValidationV2FieldDetailModel({
    field, rule, rules, geometryScope, layerId, dataset, result,
  });

  const selectTab = (tab) => onTabChange?.(tab);

  const moveTab = (event, direction) => {
    event.preventDefault();
    const nextTab = direction === 'next' ? TABS.RULE : TABS.RESULT;
    selectTab(nextTab);
    requestAnimationFrame(() => tabRefs.current[nextTab]?.focus());
  };

  const moveTabTo = (event, tab) => {
    event.preventDefault();
    selectTab(tab);
    requestAnimationFrame(() => tabRefs.current[tab]?.focus());
  };

  return <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-gmi-surface">
    <div role="tablist" aria-label="Feltinformasjon" className="flex shrink-0 gap-1 border-b border-gmi-border bg-gmi-surface px-3">
      {[[TABS.RESULT, 'Resultat'], [TABS.RULE, 'Regel']].map(([tab, label]) => (
        <button
          key={tab}
          type="button"
          role="tab"
          id={`validation-v2-field-tab-${tab}`}
          ref={(element) => { tabRefs.current[tab] = element; }}
          aria-selected={activeTab === tab}
          aria-controls={`validation-v2-field-panel-${tab}`}
          tabIndex={activeTab === tab ? 0 : -1}
          onClick={() => selectTab(tab)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowDown') moveTab(event, 'next');
            if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') moveTab(event, 'previous');
            if (event.key === 'Home') moveTabTo(event, TABS.RESULT);
            if (event.key === 'End') moveTabTo(event, TABS.RULE);
          }}
          className={`gmi-compact-button ${compactTopArea ? 'min-h-[var(--gmi-control,32px)]' : 'min-h-[calc(var(--gmi-control,32px)+4px)]'} border-b-2 px-3 text-gmi-compact font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gmi-interactive disabled:cursor-not-allowed disabled:opacity-40 ${activeTab === tab ? 'gmi-selected-control border-gmi-border-strong' : 'border-transparent text-gmi-text-subtle hover:text-gmi-navy'}`}
        >{label}</button>
      ))}
    </div>
    <div className={`min-h-0 flex-1 overflow-y-auto bg-gmi-surface px-3 ${compactTopArea ? 'py-2' : 'py-3'}`}>
      <div className="mx-auto w-full max-w-2xl px-2.5">
      {activeTab === TABS.RESULT ? (
        <div id={`validation-v2-field-panel-${TABS.RESULT}`} role="tabpanel" aria-labelledby={`validation-v2-field-tab-${TABS.RESULT}`}>
          <DiagnosticResultPanel summary={fieldDataState.summary} diagnostics={diagnostics} isLoading={fieldDataState.loading} error={fieldDataState.error} onRetry={retryFieldData} field={field} onOpenObjects={onOpenObjects} />
        </div>
      ) : (
        <div id={`validation-v2-field-panel-${TABS.RULE}`} role="tabpanel" aria-labelledby={`validation-v2-field-tab-${TABS.RULE}`}>
          <ModernRulePanel field={field} rule={rule} />
        </div>
      )}
      </div>
    </div>
  </div>;
}
