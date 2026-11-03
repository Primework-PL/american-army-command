"""Create (or replace) a super-admin for admin.aao285.gg. Run on the server as the aac user:
   sudo -u aac python3 admin-create.py <name>
The password is typed hidden (twice). A new 2FA secret is generated and shown once as a QR code (and as text) for an
authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Aegis...). Nothing is printed to logs."""
import getpass,os,shutil,subprocess,sys,urllib.parse
from pathlib import Path
from admin import AdminConsole,AdminError,totp_ok
if len(sys.argv)!=2:sys.exit(__doc__)
name=sys.argv[1];data=Path(os.environ.get('AAC_DATA_DIR') or Path(__file__).resolve().parents[2]/'outputs')
console=AdminConsole(data,None,None,None,None,None)
pw=getpass.getpass('Password (min 12 characters): ')
if pw!=getpass.getpass('Repeat password: '):sys.exit('Passwords differ')
try:secret=console.create_admin(name,pw)
except AdminError as e:sys.exit(str(e))
uri='otpauth://totp/'+urllib.parse.quote('AAO285 Admin:'+name)+'?secret='+secret+'&issuer=AAO285'
print('\nScan this in your authenticator app:\n')
if shutil.which('qrencode'):subprocess.run(['qrencode','-t','ANSIUTF8',uri])
print('Or enter this key by hand:',secret)
code=input('\nType the 6-digit code the app shows now, to check it: ').strip()
print(f'2FA OK, admin {name} is ready.' if totp_ok(secret,code) else 'Code did not match. Check the phone clock and run again.')
