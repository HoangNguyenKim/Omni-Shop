import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('OtpCodes')
@Index('IDX_OtpCodes_phone_createdAt', ['phone', 'createdAt'])
@Index('IDX_OtpCodes_requestIp_createdAt', ['requestIp', 'createdAt'])
export class OtpCode {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 25 })
  phone: string;

  @Column({ type: 'varchar', length: 128 })
  codeHash: string;

  @Column({ type: Date })
  expiresAt: Date;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: Date, nullable: true })
  consumedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'varchar', length: 64, nullable: true })
  requestIp: string | null;
}
