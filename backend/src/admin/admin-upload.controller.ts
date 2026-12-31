import {
  BadRequestException,
  Controller,
  Optional,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { memoryStorage } from 'multer';
import { AuditService } from '../audit/audit.service.js';
import { UPLOADS_DIR } from '../common/paths.js';
import {
  AdminAuthGuard,
  type AuthenticatedAdminRequest,
  extractAdminActor,
} from './guards/admin-auth.guard.js';
import { detectImageMagicBytes } from './magic-bytes.util.js';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

@Controller('admin/upload')
@UseGuards(AdminAuthGuard)
export class AdminUploadController {
  constructor(@Optional() private readonly auditService?: AuditService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: MAX_UPLOAD_BYTES,
        files: 1,
      },
    }),
  )
  async uploadImage(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<{ url: string }> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Vui lòng chọn tệp hình ảnh cần tải lên.');
    }

    if (file.buffer.length > MAX_UPLOAD_BYTES) {
      throw new BadRequestException(
        'Dung lượng ảnh vượt quá giới hạn tối đa 5MB.',
      );
    }

    const ext = detectImageMagicBytes(file.buffer);
    if (!ext) {
      throw new BadRequestException(
        'Định dạng tệp không hợp lệ. Chỉ chấp nhận ảnh thật chuẩn JPEG, PNG hoặc WebP (không nhận SVG, HTML hoặc tệp giả mạo đuôi).',
      );
    }

    await mkdir(UPLOADS_DIR, { recursive: true });
    const fileName = `${randomUUID()}.${ext}`;
    const fullPath = join(UPLOADS_DIR, fileName);

    await writeFile(fullPath, file.buffer);

    const url = `/uploads/${fileName}`;
    await this.auditService?.record({
      actor: extractAdminActor(req),
      action: 'MEDIA_UPLOADED',
      entityType: 'Media',
      entityId: fileName,
      newValue: { url, sizeBytes: file.buffer.length, ext },
      note: `Tải lên ảnh ${fileName}.`,
    });

    return { url };
  }
}
