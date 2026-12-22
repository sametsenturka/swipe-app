package app.swipe.security;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

@Service
public class TokenService {
  private final JwtEncoder encoder;
  private final Duration ttl;

  public TokenService(JwtEncoder encoder, @Value("${swipe.jwt.ttl:P30D}") Duration ttl) {
    this.encoder = encoder;
    this.ttl = ttl;
  }

  public String issue(UUID userId, boolean guest, int tokenVersion) {
    return issue(userId, guest, tokenVersion, "USER");
  }

  public String issue(UUID userId, boolean guest, int tokenVersion, String role) {
    Instant now = Instant.now();
    JwtClaimsSet claims = JwtClaimsSet.builder()
        .issuer("swipe")
        .subject(userId.toString())
        .issuedAt(now)
        .expiresAt(now.plus(ttl))
        .claim("guest", guest)
        .claim("tv", tokenVersion)
        .claim("role", role == null ? "USER" : role)
        .build();
    return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
  }

  static SecretKey key(String secret) {
    byte[] b = secret.getBytes(StandardCharsets.UTF_8);
    if (b.length < 32) throw new IllegalStateException("swipe.jwt.secret must be at least 32 bytes");
    return new SecretKeySpec(b, "HmacSHA256");
  }
}
