import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, catchError, map, Observable, of, tap } from 'rxjs';
import { AppData, Budget, Entry, Goal } from './models';

const emptyData: AppData = {
  entries: [],
  budgets: [],
  goals: []
};

@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly dataSubject = new BehaviorSubject<AppData>(emptyData);
  private activeUserId: string | null = null;

  readonly data$ = this.dataSubject.asObservable();

  constructor(
    private readonly http: HttpClient,
    private readonly auth: AuthService
  ) {
    // Load the selected account's data whenever the signed-in user changes.
    this.auth.currentUser$.subscribe(user => {
      this.activeUserId = user?.id ?? null;

      if (user) {
        this.loadUserData(user.id);
      } else {
        this.dataSubject.next(emptyData);
      }
    });
  }

  snapshot(): AppData {
    return this.dataSubject.value;
  }

  addEntry(entry: Omit<Entry, 'id'>): void {
    const newEntry: Entry = { ...entry, id: crypto.randomUUID() };
    this.update({
      ...this.snapshot(),
      entries: [newEntry, ...this.snapshot().entries]
    });
    this.persist('post', '/entries', newEntry);
  }

  editEntry(id: string, entry: Omit<Entry, 'id'>): void {
    const updatedEntry: Entry = { ...entry, id };
    const entries = this.snapshot().entries.map(existingEntry =>
      existingEntry.id === id ? updatedEntry : existingEntry
    );

    this.update({ ...this.snapshot(), entries });
    this.persist('put', `/entries/${id}`, updatedEntry);
  }

  deleteEntry(id: string): void {
    const entries = this.snapshot().entries.filter(entry => entry.id !== id);
    this.update({ ...this.snapshot(), entries });
    this.persist('delete', `/entries/${id}`);
  }

  saveBudget(budget: Omit<Budget, 'id'>, id?: string): void {
    const budgetId = id ?? crypto.randomUUID();
    const savedBudget: Budget = { ...budget, id: budgetId };
    const budgets = id
      ? this.snapshot().budgets.map(existingBudget =>
          existingBudget.id === id ? savedBudget : existingBudget
        )
      : [savedBudget, ...this.snapshot().budgets];

    this.update({ ...this.snapshot(), budgets });
    this.persist(id ? 'put' : 'post', id ? `/budgets/${id}` : '/budgets', savedBudget);
  }

  deleteBudget(id: string): void {
    const budgets = this.snapshot().budgets.filter(budget => budget.id !== id);
    this.update({ ...this.snapshot(), budgets });
    this.persist('delete', `/budgets/${id}`);
  }

  saveGoal(goal: Omit<Goal, 'id'>, id?: string): void {
    const goalId = id ?? crypto.randomUUID();
    const savedGoal: Goal = { ...goal, id: goalId };
    const goals = id
      ? this.snapshot().goals.map(existingGoal =>
          existingGoal.id === id ? savedGoal : existingGoal
        )
      : [savedGoal, ...this.snapshot().goals];

    this.update({ ...this.snapshot(), goals });
    this.persist(id ? 'put' : 'post', id ? `/goals/${id}` : '/goals', savedGoal);
  }

  addToGoal(id: string, amount: number): void {
    const goals = this.snapshot().goals.map(goal => {
      if (goal.id !== id) return goal;

      return { ...goal, saved: Math.min(goal.target, goal.saved + amount) };
    });
    const updatedGoal = goals.find(goal => goal.id === id);

    this.update({ ...this.snapshot(), goals });
    if (updatedGoal) this.persist('put', `/goals/${id}`, updatedGoal);
  }

  deleteGoal(id: string): void {
    const goals = this.snapshot().goals.filter(goal => goal.id !== id);
    this.update({ ...this.snapshot(), goals });
    this.persist('delete', `/goals/${id}`);
  }

  exportData(): Observable<string> {
    return of(JSON.stringify(this.snapshot(), null, 2));
  }

  private loadUserData(userId: string): void {
    const url = `/api/users/${encodeURIComponent(userId)}/data`;

    this.http.get<AppData>(url)
      .pipe(catchError(() => of(this.readLocalData(userId))))
      .subscribe(data => {
        // Ignore a late response if the user switched accounts while it loaded.
        if (this.activeUserId !== userId) return;

        this.dataSubject.next(data);
        this.writeLocalData(userId, data);
      });
  }

  private readLocalData(userId: string): AppData {
    try {
      const storedData = localStorage.getItem(`pocketwise-data:${userId}`);
      return storedData ? JSON.parse(storedData) as AppData : emptyData;
    } catch {
      return emptyData;
    }
  }

  private writeLocalData(userId: string, data: AppData): void {
    localStorage.setItem(`pocketwise-data:${userId}`, JSON.stringify(data));
  }

  private update(data: AppData): void {
    this.dataSubject.next(data);

    if (!this.activeUserId) return;

    this.writeLocalData(this.activeUserId, data);
    const url = `/api/users/${encodeURIComponent(this.activeUserId)}/data`;

    this.http.put<AppData>(url, data)
      .pipe(catchError(() => of(data)))
      .subscribe();
  }

  private persist(
    method: 'post' | 'put' | 'delete',
    path: string,
    body?: unknown
  ): void {
    if (!this.activeUserId) return;

    const accountPath = `/api/users/${encodeURIComponent(this.activeUserId)}${path}`;
    const request = body === undefined
      ? this.http.request(method, accountPath)
      : this.http.request(method, accountPath, { body });

    request.pipe(catchError(() => of(null))).subscribe();
  }
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly userSubject = new BehaviorSubject<AuthUser | null>(this.readUser());

  readonly currentUser$ = this.userSubject.asObservable();
  readonly isLoggedIn$ = this.currentUser$.pipe(map(user => user !== null));

  constructor(private readonly http: HttpClient) {}

  get currentUser(): AuthUser | null {
    return this.userSubject.value;
  }

  get isLoggedIn(): boolean {
    return this.currentUser !== null;
  }

  login(email: string, password: string): Observable<AuthUser> {
    return this.http
      .post<AuthUser>('/api/auth/login', { email, password })
      .pipe(tap(user => this.setUser(user)));
  }

  register(name: string, email: string, password: string): Observable<AuthUser> {
    return this.http
      .post<AuthUser>('/api/auth/register', { name, email, password })
      .pipe(tap(user => this.setUser(user)));
  }

  logout(): void {
    localStorage.removeItem('pocketwise-user');
    this.userSubject.next(null);
  }

  private setUser(user: AuthUser): void {
    localStorage.setItem('pocketwise-user', JSON.stringify(user));
    this.userSubject.next(user);
  }

  private readUser(): AuthUser | null {
    try {
      const storedUser = localStorage.getItem('pocketwise-user');
      if (!storedUser) return null;

      const user = JSON.parse(storedUser) as Partial<AuthUser>;
      const isValidUser = typeof user.id === 'string'
        && typeof user.name === 'string'
        && typeof user.email === 'string';

      if (isValidUser) return user as AuthUser;

      localStorage.removeItem('pocketwise-user');
      return null;
    } catch {
      return null;
    }
  }
}
