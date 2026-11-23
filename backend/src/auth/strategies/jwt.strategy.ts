import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { AuthService, JwtPayload } from "../auth.service";
import { UsersService } from "../../users/users.service";
import { jwtSecret } from "../jwt.config";
import { tokenIsCurrent } from "../session-version";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: jwtSecret(),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.usersService.getUserById(payload.sub);
    if (!user || (user as any).deletedAt) {
      throw new UnauthorizedException();
    }
    // Password resets/changes bump tokenVersion so older tokens stop working.
    if (!tokenIsCurrent(payload.tv, (user as any).tokenVersion)) {
      throw new UnauthorizedException("Session expired. Please sign in again.");
    }
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      name: user.name,
    };
  }
}
