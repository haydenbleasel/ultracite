interface User {
  id: number | string;
}

const users: User[] = [{ id: 0 }, { id: 7 }];

export const check = (value: string | number | boolean | null | undefined): unknown =>
  users.some((user) => Number(user.id) === Number(value));
