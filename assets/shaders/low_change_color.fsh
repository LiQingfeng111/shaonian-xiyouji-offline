#ifdef GL_ES
precision mediump float;
#endif

#define PI 3.14159265359
varying vec4 v_fragmentColor;
varying vec2 v_texCoord;

void main (void) {
	vec4 tColor = texture2D(CC_Texture0, v_texCoord);
	gl_FragColor = tColor * vec4(vec3(0.5 + pow(0.9 * sin(v_texCoord.y * PI / 2 + CC_Time[1] * 0.3), 2.)), 1);
}
