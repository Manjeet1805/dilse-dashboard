export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="empty"><b>{title}</b>{children}</div>;
}

export function LoadError({ error }: { error: unknown }) {
  return (
    <div className="flash err" role="alert">
      The numbers could not be loaded: {(error as Error)?.message ?? String(error)}. If this is a new setup, run
      supabase/schema.sql in the Supabase SQL editor.
    </div>
  );
}
