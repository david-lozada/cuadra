import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    // Org managers must not receive system roles (master/admin) for assignment UIs.
    const where = { type: 'org' };
    const [data, total] = await Promise.all([
      this.prisma.role.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ level: 'desc' }, { slug: 'asc' }],
      }),
      this.prisma.role.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async findOne(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('ROLE.NOT_FOUND');
    return role;
  }
}
