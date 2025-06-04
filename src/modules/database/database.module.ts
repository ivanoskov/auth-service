import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const databaseConfig = configService.get('database');

        return {
          type: 'postgres',
          url: databaseConfig?.url,
          autoLoadEntities: true,
          synchronize: false,
          migrationsRun: true,
          migrations: ['dist/migrations/*.js']
        };
      }
    })
  ]
})
export class DatabaseModule {}
