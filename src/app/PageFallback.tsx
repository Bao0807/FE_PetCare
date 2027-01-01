import { Container, Skeleton } from '@common/components';

export function PageFallback() {
  return (
    <Container className="py-10 space-y-6">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-72 w-full" />
        ))}
      </div>
    </Container>
  );
}
