# REST API

Базовый адрес: `http://localhost:3000/api`

## POST /auth/register
- **Описание:** создание нового пользователя и моментальная выдача токенов
- **Body:**
```json
{
  "email": "user@example.com",
  "password": "strong-password",
  "firstName": "Jane",
  "lastName": "Doe"
}
```
- **Ответ:**
```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "refreshTokenExpiresAt": "2024-01-01T00:00:00.000Z",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "firstName": "Jane",
    "lastName": "Doe",
    "role": "user"
  }
}
```

## POST /auth/login
- **Описание:** аутентификация по email и паролю (Passport Local)
- **Body:**
```json
{
  "email": "user@example.com",
  "password": "strong-password"
}
```
- **Ответ:** идентичен `POST /auth/register`

## POST /auth/refresh
- **Описание:** получение новой пары access/refresh по действующему refresh токену
- **Body:**
```json
{
  "refreshToken": "uuid-string"
}
```
- **Ответ:** идентичен `POST /auth/register`

## GET /auth/profile
- **Описание:** получение данных пользователя по access JWT
- **Заголовки:** `Authorization: Bearer <accessToken>`
- **Ответ:**
```json
{
  "userId": "uuid",
  "email": "user@example.com",
  "role": "user"
}
```

## GET /auth/admin/profile
- **Описание:** пример защищённого эндпоинта только для администраторов
- **Заголовки:** `Authorization: Bearer <accessToken>` (токен должен содержать `role: admin`)
- **Ответ:** идентичен `GET /auth/profile`

## Swagger
Документация доступна по адресу `/api/docs`. Swagger генерируется автоматически из DTO и декораторов.
