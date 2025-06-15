# Архитектура сервиса аутентификации

## Общая схема
```
Client → AuthController → AuthService
                ↓                ↓
          Passport Guards    UsersService (TypeORM)
                ↓                ↓
        Local/JWT Strategies  TokensService → RefreshToken Repository
                ↓
          JwtStrategy → защищённые контроллеры
```

Сервис разделён на модули, каждый отвечает за свой кусок доменной логики. `AppModule` подключает глобальные модули конфигурации и базы данных, а также регистрирует `AuthModule`, `UsersModule` и `TokensModule`.

## Модули
- **AuthModule** — контроллер, сервис и стратегии аутентификации. Использует Passport (`local` и `jwt`) для проверки пользователей и выдачи JWT.
- **UsersModule** — инкапсулирует работу с сущностью `User`, предоставляет `UsersService` с методами поиска и создания пользователей через TypeORM.
- **TokensModule** — отвечает за хранение и проверку refresh-токенов. Токены не сохраняются в открытом виде: перед записью они хешируются алгоритмом SHA-256.
- **DatabaseModule** — настраивает подключение TypeORM к PostgreSQL c `autoLoadEntities` и поддержкой миграций.
- **Config** — выносит логику чтения и валидации переменных окружения. Все модули получают конфигурацию через `ConfigService`.
- **Common** — содержит декораторы и guard'ы общего назначения. Добавлен `RolesGuard` и декоратор `@Roles` для ограничения доступа по ролям.

## Основные сценарии
### Регистрация
1. `POST /api/auth/register` принимает `RegisterDto`.
2. `AuthService` проверяет уникальность email, хеширует пароль (`bcrypt`).
3. `UsersService` сохраняет пользователя, возвращает сущность `User`.
4. `AuthService` создаёт access JWT (`JwtService`) и refresh токен (`TokensService`).
5. Клиент получает пару токенов и данные пользователя.

### Логин
1. `POST /api/auth/login` → `LocalAuthGuard` (Passport Strategy `local`).
2. `AuthService.validateUser` проверяет email/пароль, возвратает пользователя.
3. `AuthController` вызывает `AuthService.login` → выдаёт новую пару токенов.

### Обновление токенов
1. Клиент отправляет `POST /api/auth/refresh` с refresh токеном.
2. `TokensService.validateRefreshToken` ищет записи в таблице `refresh_tokens`, проверяет срок действия.
3. `AuthService` получает пользователя, удаляет использованный refresh токен и возвращает новую пару токенов.

### Доступ к защищённым ресурсам
1. Любой контроллер под `@UseGuards(JwtAuthGuard)` принимает только запросы с Bearer access токеном.
2. `JwtStrategy` валидирует подпись и срок действия, прокидывает payload (`userId`, `email`, `role`) в `request.user`.
3. Для ролевых проверок добавлен `RolesGuard`, который совместно с декоратором `@Roles` фильтрует доступ по `user.role`.

## Сущности
### User (`users`)
- `id` (UUID)
- `email` (уникальный)
- `passwordHash`
- `firstName`, `lastName`
- `role` (`user`, `admin`)
- `createdAt`, `updatedAt`

### RefreshToken (`refresh_tokens`)
- `id` (UUID)
- `tokenHash` (SHA-256)
- `userId`
- `expiresAt`
- `createdAt`

## Конфигурация
- `src/config/configuration.ts` — дефолтные значения и группировка параметров (`app`, `database`, `auth`).
- `src/config/validation.ts` — Joi-схема, гарантирующая наличие критичных секретов и корректные типы портов/TTL.

### Важные переменные окружения
| Переменная | Назначение |
|---|---|
| `DATABASE_URL` | Строка подключения TypeORM к PostgreSQL |
| `JWT_ACCESS_SECRET` | Секрет для подписи access JWT |
| `JWT_REFRESH_SECRET` | **(опционально)** можно использовать, если перейдёте на refresh токены в формате JWT |
| `JWT_ACCESS_TTL` | Время жизни access токена (например, `15m`) |
| `JWT_REFRESH_TTL` | TTL refresh токенов (`7d`) |
| `BCRYPT_SALT_ROUNDS` | Количество раундов соли для хеширования паролей |

## Расширение
- Добавьте роли и guard'ы на основе `role` в JWT payload (`RolesGuard`).
- Внедрите подтверждение email (генерация токена + отправка письма).
- Реализуйте отзыв refresh токенов при выходе пользователя и ограничение числа активных токенов.
- Подключите мониторинг и логирование (например, `pino` или `winston`).
