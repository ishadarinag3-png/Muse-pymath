/** `Pi` — page intro: an h1 title and a description paragraph. */
export function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="page-intro">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}
