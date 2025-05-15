import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity('users')
@Index(['authProvider', 'authProviderId'], { unique: true, where: '"authProvider" IS NOT NULL AND "authProviderId" IS NOT NULL' }) // Constraint for users logged in via OAuth
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
  email?: string | null;

  @Column({ type: 'varchar', nullable: true })
  password?: string | null; // For traditional login

  @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
  suiWalletAddress?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  displayName?: string | null;

  @Column({ type: 'varchar', nullable: true })
  salt?: string | null; // zkLogin salt

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'varchar', nullable: true })
  profileImageUrl?: string;

  @Column({ default: false })
  isAdmin: boolean;

  // --- Campos para zkLogin/OAuth ---
  @Column({ type: 'varchar', length: 50, nullable: true }) // e.g., 'google', 'facebook', 'twitch'
  authProvider?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true }) // The 'sub' claim from the OAuth provider
  authProviderId?: string | null;
}