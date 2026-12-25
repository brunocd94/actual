package org.myfinances;

import static org.junit.Assert.assertEquals;

import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.Test;

public class OAuthCodesTest {

    @Test
    public void makesTheChallengeOfTheStandardsExample() {
        // RFC 7636, appendix B.
        assertEquals(
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
            OAuthCodes.challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")
        );
    }

    @Test
    public void escapesFormFields() {
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("scope", "a b");
        fields.put("redirect_uri", "org.myfinances://x");

        assertEquals("scope=a+b&redirect_uri=org.myfinances%3A%2F%2Fx", OAuthCodes.form(fields));
    }
}
