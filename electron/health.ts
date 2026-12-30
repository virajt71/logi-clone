/** The problems there are now, from every part of the app. */
import type { Problem } from '../shared/health';

export class Health {
  private readonly problems = new Map<string, Problem>();
  private readonly listeners = new Set<(problems: Problem[]) => void>();

  raise(problem: Problem): void {
    if (this.problems.get(problem.id)?.message === problem.message) return;
    this.problems.set(problem.id, problem);
    this.tell();
  }

  clear(id: string): void {
    if (this.problems.delete(id)) this.tell();
  }

  list(): Problem[] {
    return [...this.problems.values()];
  }

  subscribe(listener: (problems: Problem[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private tell(): void {
    const all = this.list();
    this.listeners.forEach((listener) => listener(all));
  }
}
