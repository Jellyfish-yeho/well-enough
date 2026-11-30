package dev.haepari.wellenough.web;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param secureCookie HTTPS에서만 쿠키를 보내게 할지. 로컬(http)에서만 끈다.
 */
@ConfigurationProperties("app.anonymous-id")
public record AnonymousIdProperties(@DefaultValue("true") boolean secureCookie) {
}
