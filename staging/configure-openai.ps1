$ErrorActionPreference = 'Stop'
$privateFolder = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../.staging'))
[System.IO.Directory]::CreateDirectory($privateFolder) | Out-Null
$keyPath = Join-Path $privateFolder 'openai-api-key.txt'
$secureKey = Read-Host 'Nhap OpenAI API key (an noi dung, khong gui vao chat)' -AsSecureString
$keyPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
try {
  $apiKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($keyPtr)
  if (!$apiKey.StartsWith('sk-') -or $apiKey.Length -lt 20) { throw 'Khoa API khong hop le. Chua luu.' }
  [System.IO.File]::WriteAllText($keyPath, $apiKey, [System.Text.UTF8Encoding]::new($false))
  $acl = [System.Security.AccessControl.FileSecurity]::new()
  $acl.SetAccessRuleProtection($true,$false)
  $currentSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
  $rule = [System.Security.AccessControl.FileSystemAccessRule]::new($currentSid,'FullControl','Allow')
  $acl.AddAccessRule($rule)
  Set-Acl -LiteralPath $keyPath -AclObject $acl
  Write-Host 'Da luu khoa rieng tren may chu local. Tai lai trang AI de kiem tra ket noi. Khong dan khoa vao chat.'
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($keyPtr)
  $apiKey = $null
}
