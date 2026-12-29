#ifdef GL_ES
precision mediump float;
#endif

#define PI 3.14159265359
varying vec4 v_fragmentColor;
varying vec2 v_texCoord;

void main (void) {
	float alpha = texture2D(CC_Texture0, v_texCoord).a;
	gl_FragColor = v_fragmentColor * vec4(vec3(0.5 + pow(0.9 * sin(v_texCoord.y * PI), 2.)), alpha);
}
