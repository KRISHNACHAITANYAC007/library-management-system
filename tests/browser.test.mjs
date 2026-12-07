import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium, firefox, webkit } from 'playwright';
import mongoose from 'mongoose';
import { User } from '../src/models/user.model.js';
import { Book } from '../src/models/book.model.js';
import { BorrowRecord } from '../src/models/borrowRecord.model.js';
import { Notification } from '../src/models/notification.model.js';
import { Request } from '../src/models/request.model.js';
import { smtpFixture } from './helpers/smtpFixture.mjs';

test('browser registration, login and member dashboard', {timeout:300000}, async t => {
  assert.equal(process.env.MONGODB_URI,'mongodb://127.0.0.1:27017/library_ci?replicaSet=rs0');
  const mail=await smtpFixture(t,'http://localhost:'+(process.env.PORT||8000));
  const server=spawn(process.execPath,['src/index.js'],{stdio:'inherit',env:mail.env});
  t.after(()=>server.kill());
  const base='http://localhost:'+(process.env.PORT||8000);
  let ready=false;
  for(let i=0;i<60;i++){
    try{if((await fetch(base)).ok){ready=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,500));
  }
  assert.ok(ready,'server startup');
  const engine=process.env.BROWSER_ENGINE||'chromium';
  const browser=await ({chromium,firefox,webkit}[engine]).launch({headless:true});
  console.log('Browser engine: '+engine);
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const pageErrors=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  const suffix=Date.now();
  const email='browser'+suffix+'@example.test';
  const password='BrowserTest123!';
  await page.goto(base+'/register.html');
  await page.locator('#fullName').fill('Browser Test Student');
  await page.locator('#username').fill('browser'+suffix);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  const registered=page.waitForResponse(r=>r.url().endsWith('/api/users/register')&&r.request().method()==='POST');
  await page.locator('button[type=submit]').click();
  assert.equal((await registered).status(),201);
  await page.waitForURL('**/login.html');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  const logged=page.waitForResponse(r=>r.url().endsWith('/api/users/login')&&r.request().method()==='POST');
  await page.locator('button[type=submit]').click();
  assert.equal((await logged).status(),200);
  await page.waitForURL('**/student_faculty_dashboard.html');
  await page.waitForLoadState('networkidle');
  const status=await page.evaluate(async()=> (await fetch('/api/books/get-all-books',{credentials:'include'})).status);
  assert.equal(status,200,'browser cookie session must authorize catalog');
  await mongoose.connect(process.env.MONGODB_URI);
  t.after(()=>mongoose.disconnect());
  const member=await User.findOne({email});
  const librarian=await User.create({fullName:'Browser Librarian',username:'lib'+suffix,email:'lib'+suffix+'@example.test',password,role:'librarian'});
  const admin=await User.create({fullName:'Browser Admin',username:'admin'+suffix,email:'admin'+suffix+'@example.test',password,role:'admin'});
  const makeBook=(title,isbn,availableCopies)=>Book.create({title,author:'Browser Author',edition:2,branch:'CSE',publish_year:2025,isbn_no:isbn,totalCopies:2,availableCopies});
  const late=await makeBook('Overdue browser book','late'+suffix,1);
  const soon=await makeBook('Due soon browser book','soon'+suffix,1);
  const available=await makeBook('Catalog browser book','catalog'+suffix,2);
  await BorrowRecord.create([{user:member._id,book:late._id,dueDate:new Date(Date.now()-49*3600000)},{user:member._id,book:soon._id,dueDate:new Date(Date.now()+86400000)}]);
  const note=await Notification.create({user:member._id,message:'Browser test notice'});
  const foreign=await Notification.create({user:librarian._id,message:'Staff notice'});
  await t.test('member dashboards and live fines',async()=>{
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('fineAmount')?.textContent==='30');
    assert.equal(await page.locator('#issuedCount').textContent(),'2');
    assert.equal(await page.locator('#dueSoonCount').textContent(),'1');
    await page.goto(base+'/stu_fine.html');
    await page.waitForFunction(()=>document.getElementById('fineTotal')?.textContent==='₹30');
    assert.match(await page.locator('#fineTable').textContent(),/Overdue browser book/);
    assert.equal(await page.getByRole('button',{name:'Pay Fine'}).count(),0);
    await page.goto(base+'/getDueSoonBooks.html');
    await page.locator('#booksTableBody').getByText('Due soon browser book').waitFor();
    assert.doesNotMatch(await page.locator('#booksTableBody').textContent(),/Overdue browser book/);
  });
  await t.test('catalog edition search and request submission',async()=>{
    await page.goto(base+'/book_search.html?q=2');
    await page.locator('#bookContainer').getByText('Catalog browser book').waitFor();
    await page.locator('#bookSearchInput').fill('2');
    await page.locator('#bookContainer').getByText('Catalog browser book').waitFor();
    const card=page.locator('.book').filter({hasText:'Catalog browser book'});
    const posted=page.waitForResponse(r=>r.url().endsWith('/api/request/create')&&r.request().method()==='POST');
    await card.getByRole('button',{name:'Request Book'}).click();
    assert.equal((await posted).status(),200);
    assert.ok(await Request.exists({user:member._id,book:available._id,status:'pending'}));
  });
  await t.test('notification read and report authorization',async()=>{
    await page.goto(base+'/my_notifications.html');
    const item=page.locator('.notification').filter({hasText:'Browser test notice'});
    await item.waitFor();
    const marked=page.waitForResponse(r=>r.url().endsWith('/api/notification/'+note._id)&&r.request().method()==='PATCH');
    await item.click();
    assert.equal((await marked).status(),200);
    assert.equal((await Notification.findById(note._id)).read,true);
    const checks=await page.evaluate(async id=>[(await fetch('/api/dashboard/stats')).status,(await fetch('/api/notification/'+id,{method:'PATCH'})).status],String(foreign._id));
    assert.deepEqual(checks,[403,404]);
  });
  const login=async(account,dashboard)=>{
    const p=await browser.newPage();
    p.on('pageerror',e=>pageErrors.push(p.url()+': '+e.message));
    p.on('dialog',d=>d.accept());
    await p.goto(base+'/login.html');
    await p.locator('#email').fill(account.email);
    await p.locator('#password').fill(password);
    const response=p.waitForResponse(r=>r.url().endsWith('/api/users/login')&&r.request().method()==='POST');
    await p.locator('button[type=submit]').click();
    assert.equal((await response).status(),200,'fixture login must succeed');
    await p.waitForURL('**/'+dashboard);
    await p.waitForLoadState('networkidle');
    return p;
  };
  await t.test('librarian approvals and staff reports',async()=>{
    const p=await login(librarian,'librarian_dashboard.html');
    await p.goto(base+'/verify_transactions.html');
    const row=p.locator('#transactions tr').filter({hasText:'Catalog browser book'});
    await row.getByRole('button',{name:'Approve'}).waitFor();
    const approved=p.waitForResponse(r=>r.url().endsWith('/api/request/handle')&&r.request().method()==='PATCH');
    await row.getByRole('button',{name:'Approve'}).click();
    assert.equal((await approved).status(),200);
    await p.waitForFunction(()=>document.getElementById('transactionSummary')?.textContent==='0 pending requests');
    assert.equal((await Book.findById(available._id)).availableCopies,1);
    await p.goto(base+'/reports.html');
    await p.waitForFunction(()=>document.getElementById('totalUsers')?.textContent==='3');
    assert.equal(await p.locator('#issuedBooks').textContent(),'3');
    assert.equal(await p.locator('#totalFines').textContent(),'₹30');
    await p.waitForLoadState('networkidle');
    await p.close();
  });
  await t.test('admin report and member logout',async()=>{
    const p=await login(admin,'admin_dashboard.html');
    await p.locator('#notificationsList').getByText('No notifications',{exact:true}).waitFor();
    await p.goto(base+'/reports.html');
    await p.waitForFunction(()=>document.getElementById('totalUsers')?.textContent==='3');
    await p.waitForLoadState('networkidle');
    await p.close();
    await page.goto(base+'/student_faculty_dashboard.html');
    await page.waitForFunction(()=>document.getElementById('fineAmount')?.textContent==='30');
    await page.locator('.logout a').click();
    await page.waitForURL('**/login.html');
    assert.equal(await page.evaluate(()=>localStorage.getItem('currentUser')),null);
    await page.goto(base+'/stu_fine.html',{waitUntil:'domcontentloaded'});
    await page.waitForURL('**/login.html',{waitUntil:'domcontentloaded'});
  });
  await t.test('catalog punctuation renders literally and removal preserves ISBN',async()=>{
    const p=await login(librarian,'librarian_dashboard.html');
    const title='Algorithms <Basics> & Practice';
    const isbn="edition's-"+suffix;
    const sample=await makeBook(title,isbn,2);
    await p.goto(base+'/remove_book.html');
    const row=p.locator('tr').filter({hasText:title});
    await row.waitFor();
    assert.match(await row.textContent(),/Algorithms <Basics> & Practice/);
    assert.ok((await row.locator('td').nth(1).textContent()).includes(isbn));
    const removed=p.waitForResponse(r=>r.url().includes('/api/books/remove-book/')&&r.request().method()==='DELETE');
    await row.getByRole('button',{name:'Remove'}).click();
    assert.equal((await removed).status(),200);
    assert.equal((await Book.findById(sample._id)).archived,true);
    await p.waitForLoadState('networkidle');
    await p.close();
  });
  await t.test('mobile viewport login and member navigation',async()=>{
    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    mobile.on('pageerror',e=>pageErrors.push(e.message));
    mobile.on('dialog',d=>d.accept());
    await mobile.goto(base+'/login.html');
    await mobile.locator('#email').fill(email);
    await mobile.locator('#password').fill(password);
    await mobile.locator('button[type=submit]').click();
    await mobile.waitForURL('**/student_faculty_dashboard.html');
    await mobile.waitForFunction(()=>document.getElementById('fineAmount')?.textContent==='30');
    for(const url of ['student_faculty_dashboard.html','stu_fine.html','getDueSoonBooks.html','book_search.html']){
      await mobile.goto(base+'/'+url);
      await mobile.locator('main').waitFor();
      await mobile.waitForLoadState('networkidle');
      const layout=await mobile.evaluate(()=>({width:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
      console.log('Mobile layout '+url+': '+JSON.stringify(layout));
      assert.ok(layout.doc<=layout.width+2 && layout.body<=layout.width+2,'page must fit viewport: '+url);
    }
    await mobile.close();
  });
  await t.test('access-cookie expiry refreshes session and logout revokes refresh',async()=>{
    const p=await login({email},'student_faculty_dashboard.html');
    await p.waitForLoadState('networkidle');
    await p.context().clearCookies({name:'accessToken'});
    await p.reload();
    await p.waitForFunction(()=>document.getElementById('fineAmount')?.textContent==='30');
    assert.ok((await p.context().cookies()).some(c=>c.name==='accessToken'));
    await p.context().clearCookies({name:'accessToken'});
    await p.locator('.logout a').click();
    await p.waitForURL('**/login.html',{waitUntil:'domcontentloaded'});
    assert.equal((await p.context().cookies()).filter(c=>['accessToken','refreshToken'].includes(c.name)).length,0);
    assert.equal((await User.findById(member._id)).sessionId,undefined);
    await p.close();
  });
  await t.test('mobile own profile and administrator edit',async()=>{
    const memberPage=await login({email},'student_faculty_dashboard.html');
    try{
      await memberPage.setViewportSize({width:390,height:844});
      await memberPage.getByRole('link',{name:'My profile'}).click();
      await memberPage.waitForURL('**/profile.html');
      await memberPage.locator('#profileName').fill('Browser Edited Member');
      await memberPage.locator('#profileUsername').fill('browseredited'+suffix);
      assert.equal(await memberPage.locator('#profileEmail').getAttribute('readonly'),'');
      assert.equal(await memberPage.locator('#profileRole').getAttribute('readonly'),'');
      await memberPage.getByRole('button',{name:'Save profile'}).click();
      await memberPage.getByText('Profile updated successfully.',{exact:true}).waitFor();
      assert.ok(await memberPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
      await memberPage.getByRole('link',{name:'Back to dashboard'}).click();
      await memberPage.waitForFunction(()=>document.getElementById('welcomeName')?.textContent==='Browser Edited Member');
      const denied=await memberPage.evaluate(async id=>(await fetch('/api/users/update/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:'Denied'})})).status,String(librarian._id));
      assert.equal(denied,403);
    }finally{await memberPage.close();}
    const p=await login(admin,'admin_dashboard.html');
    try{
      await p.goto(base+'/manage_users.html');
      const row=p.locator('#userTable tr').filter({hasText:'Browser Edited Member'});
      await row.getByRole('button',{name:'Edit',exact:true}).click();
      await p.locator('#editFullName').fill('Admin Edited Member');
      assert.equal(await p.locator('#editRole').getAttribute('readonly'),'');
      await p.getByRole('button',{name:'Save changes'}).click();
      await p.getByText('User profile updated successfully.',{exact:true}).waitFor();
      await p.locator('#userTable').getByText('Admin Edited Member',{exact:true}).waitFor();
      assert.equal((await User.findById(member._id)).fullName,'Admin Edited Member');
      await p.setViewportSize({width:390,height:844});
      await p.locator('#userTable tr').filter({hasText:'Admin Edited Member'}).getByRole('button',{name:'Edit',exact:true}).click();
      assert.ok(await p.locator('#userEditPanel').evaluate(el=>el.getBoundingClientRect().width<=innerWidth));
      await p.getByRole('button',{name:'Cancel',exact:true}).click();
      assert.equal(await p.locator('#userEditPanel').isVisible(),false);
    }finally{await p.close();}
  });
  await t.test('mobile password recovery through isolated email',async()=>{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    p.on('pageerror',e=>pageErrors.push(e.message));
    try {
      await p.goto(base+'/login.html');
      await p.getByRole('link',{name:'Forgot password?'}).click();
      await p.locator('#email').fill(email);
      await p.getByRole('button',{name:'Send reset link'}).click();
      await p.waitForFunction(()=>document.getElementById('recovery-status')?.textContent.includes('If an account exists'));
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
      const token=await mail.token();
      await p.goto(base+'/reset-password.html#token='+token);
      await p.locator('#newPassword').fill('ResetBrowser123!');
      await p.locator('#confirmPassword').fill('Mismatch123!');
      await p.getByRole('button',{name:'Reset password'}).click();
      await p.getByText('Passwords must match.').waitFor();
      await p.locator('#confirmPassword').fill('ResetBrowser123!');
      await p.getByRole('button',{name:'Reset password'}).click();
      await p.getByText('Password reset successfully.',{exact:false}).waitFor();
      assert.equal(new URL(p.url()).hash,'');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
      await p.getByRole('link',{name:'Back to login'}).click();
      await p.locator('#email').fill(email);
      await p.locator('#password').fill('ResetBrowser123!');
      await p.getByRole('button',{name:'Log In'}).click();
      await p.waitForURL('**/student_faculty_dashboard.html');
    } finally { await p.close(); }
  });
  await t.test('admin deactivates and reactivates an account on mobile',async()=>{
    const account=await User.create({fullName:'Browser Status Member',username:'status'+suffix,email:'status'+suffix+'@example.test',password});
    const p=await login(admin,'admin_dashboard.html');
    const memberPage=await login(account,'student_faculty_dashboard.html');
    try{
      await p.setViewportSize({width:390,height:844});
      await p.goto(base+'/manage_users.html');
      const row=p.locator('#userTable tr').filter({hasText:'Browser Status Member'});
      await row.getByRole('button',{name:'Deactivate',exact:true}).click();
      await row.getByRole('button',{name:'Reactivate',exact:true}).waitFor();
      assert.equal(await row.locator('td').nth(4).textContent(),'Inactive');
      assert.ok(await p.locator('.user-edit-scroll').evaluate(el=>el.getBoundingClientRect().width<=innerWidth+2));
      await memberPage.goto(base+'/profile.html');
      await memberPage.waitForURL('**/login.html');
      await memberPage.locator('#email').fill(account.email);
      await memberPage.locator('#password').fill(password);
      const denied=memberPage.waitForResponse(r=>r.url().endsWith('/api/users/login'));
      await memberPage.getByRole('button',{name:'Log In'}).click();
      assert.equal((await denied).status(),401);
      await row.getByRole('button',{name:'Reactivate',exact:true}).click();
      await row.getByRole('button',{name:'Deactivate',exact:true}).waitFor();
      assert.equal(await row.locator('td').nth(4).textContent(),'Active');
      await memberPage.getByRole('button',{name:'Log In'}).click();
      await memberPage.waitForURL('**/student_faculty_dashboard.html');
    }finally{await memberPage.close();await p.close();}
  });
  await t.test('member and librarian request history on mobile',async()=>{
    const account=await User.create({fullName:'Browser History Member',username:'history'+suffix,email:'history'+suffix+'@example.test',password});
    const sample=await makeBook('History <Book> '+suffix,'history-'+suffix,2);
    const m=await login(account,'student_faculty_dashboard.html');
    const p=await login(librarian,'librarian_dashboard.html');
    try{
      await m.setViewportSize({width:390,height:844});
      await p.setViewportSize({width:390,height:844});
      const post=()=>m.evaluate(async id=>{const r=await fetch('/api/request/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bookId:id,type:'issue'})});return r.status;},String(sample._id));
      assert.equal(await post(),200);
      await m.goto(base+'/my_requests.html');
      const mr=m.locator('#requestTable tr').filter({hasText:'History <Book>'});
      await mr.getByRole('button',{name:'Cancel'}).click();
      await mr.getByText('cancelled',{exact:true}).waitFor();
      assert.equal(await mr.getByRole('button',{name:'Cancel'}).count(),0);
      assert.equal(await post(),200);
      await p.goto(base+'/manage_requests.html');
      await p.locator('#historyStatus').selectOption('pending');
      const pr=p.locator('#requestTable tr').filter({hasText:'History <Book>'});
      await Promise.all([
        p.waitForNavigation({waitUntil:'networkidle'}),
        pr.getByRole('button',{name:'Reject',exact:true}).click()
      ]);
      await p.locator('#historyStatus').selectOption('rejected');
      await pr.getByText('rejected',{exact:true}).waitFor();
      assert.equal(await pr.getByRole('button',{name:'Reject',exact:true}).count(),0);
      await m.reload();
      await m.locator('#historyStatus').selectOption('rejected');
      await mr.getByText('rejected',{exact:true}).waitFor();
      assert.ok((await mr.textContent()).includes(librarian.fullName));
      for(const view of [m,p])assert.ok(await view.locator('.request-history-table').evaluate(el=>el.getBoundingClientRect().width<=innerWidth+2));
      await p.goto(base+'/issue_requests.html');
      await p.locator('#issueRequests').getByText('No Issue Requests Found',{exact:false}).waitFor();
    }finally{await m.close();await p.close();}
  });
  await t.test('librarian counter issue and return on mobile',async()=>{
    const account=await User.create({fullName:'Browser Counter Member',username:'counter'+suffix,email:'counter'+suffix+'@example.test',password});
    const sample=await makeBook('Counter Book '+suffix,'counter'+suffix,2);
    const p=await login(librarian,'librarian_dashboard.html');
    try{
      await p.setViewportSize({width:390,height:844});
      await p.getByRole('link',{name:/Issue \/ Return at counter/}).click();
      await p.locator('#counterMember option[value="'+account._id+'"]').waitFor({state:'attached'});
      await p.locator('#memberSearch').fill('Browser Counter');
      await p.locator('#counterMember').selectOption(String(account._id));
      await p.locator('#bookSearch').fill('Counter Book');
      await p.locator('#counterBook').selectOption(String(sample._id));
      await p.getByRole('button',{name:'Issue book',exact:true}).click();
      await p.getByText('Book issued successfully.',{exact:false}).waitFor();
      const record=await BorrowRecord.findOne({user:account._id,book:sample._id,status:'issued'});
      assert.ok(record);
      assert.equal(record.issueSource,'counter');
      assert.equal((await Book.findById(sample._id)).availableCopies,1);
      await p.locator('#counterLoan').selectOption(String(record._id));
      await p.getByRole('button',{name:'Return book',exact:true}).click();
      await p.getByText('Book returned successfully.',{exact:false}).waitFor();
      assert.equal((await BorrowRecord.findById(record._id)).status,'returned');
      assert.equal((await Book.findById(sample._id)).availableCopies,2);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
      await p.getByRole('link',{name:'Borrow records',exact:true}).click();
      const row=p.locator('#borrowRecords tr').filter({hasText:'Browser Counter Member'});
      await row.getByText('returned',{exact:true}).waitFor();
      assert.ok((await row.textContent()).includes(librarian.fullName));
    }finally{await p.close();}
  });
  await t.test('mobile renewal request and librarian approval',async()=>{
    const account=await User.create({fullName:'Browser Renew Member',username:'renew'+suffix,email:'renew'+suffix+'@example.test',password});
    const sample=await makeBook('Renew Book '+suffix,'renew'+suffix,1);
    const initial=await BorrowRecord.create({user:account._id,book:sample._id,dueDate:new Date(Date.now()+86400000*5)});
    const m=await login(account,'student_faculty_dashboard.html');
    const p=await login(librarian,'librarian_dashboard.html');
    try{
      await m.setViewportSize({width:390,height:844});
      await m.goto(base+'/getIssued_books.html');
      const row=m.locator('#booksTableBody tr').filter({hasText:'Renew Book'});
      await row.getByRole('button',{name:'Request Renewal'}).click();
      await row.getByText('Pending',{exact:true}).waitFor();
      assert.equal(await row.getByRole('button',{name:'Request Return'}).isDisabled(),true);
      await m.goto(base+'/my_requests.html');
      await m.locator('#requestTable').getByText('renew',{exact:true}).waitFor();
      await p.setViewportSize({width:390,height:844});
      await p.getByRole('link',{name:/Renewal Requests/}).click();
      const staffRow=p.locator('#requestTable tr').filter({hasText:'Renew Book'});
      await staffRow.getByRole('button',{name:'Approve',exact:true}).click();
      await staffRow.getByText('approved',{exact:true}).waitFor();
      assert.ok((await staffRow.textContent()).includes('New due'));
      await m.goto(base+'/getIssued_books.html');
      await row.getByText('Used (1/1)',{exact:true}).waitFor();
      assert.equal(await row.getByRole('button',{name:'Request Renewal'}).isDisabled(),true);
      assert.equal(await row.getByRole('button',{name:'Request Return'}).isEnabled(),true);
      const updated=await BorrowRecord.findById(initial._id);
      assert.equal(+updated.dueDate,+initial.dueDate+86400000*10);
      assert.equal((await Book.findById(sample._id)).availableCopies,1);
      assert.ok(await m.locator('.request-history-table').evaluate(el=>el.getBoundingClientRect().width<=innerWidth+2));
    }finally{await m.close();await p.close();}
  });
  await t.test('mobile offline payment and member receipt',async()=>{
    const account=await User.create({fullName:'Browser Payment Member',username:'pay'+suffix,email:'pay'+suffix+'@example.test',password});
    const sample=await makeBook('Payment Book '+suffix,'pay'+suffix,2);
    const record=await BorrowRecord.create({user:account._id,book:sample._id,status:'returned',dueDate:new Date(Date.now()-86400000*3),returnDate:new Date(),fine:30});
    const m=await login(account,'student_faculty_dashboard.html');
    const p=await login(librarian,'librarian_dashboard.html');
    try{
      await m.setViewportSize({width:390,height:844});await m.goto(base+'/stu_fine.html');
      await m.waitForFunction(()=>document.getElementById('fineOutstanding')?.textContent==='₹30');
      assert.equal(await m.locator('#finePaid').textContent(),'₹0');
      await p.setViewportSize({width:390,height:844});await p.getByRole('link',{name:/Fine Payments/}).click();
      await p.locator('#fineSearch').fill('Browser Payment Member');
      const row=p.locator('#staffFineTable tr').filter({hasText:'Browser Payment Member'});
      await row.getByRole('button',{name:'Settle fine'}).click();
      await p.locator('#paymentMethod').selectOption('upi');
      await p.locator('#paymentReference').fill('000987654321');
      await p.locator('#paymentConfirmed').check();
      await p.getByRole('button',{name:'Record payment',exact:true}).click();
      await p.getByText('Fine payment recorded successfully.',{exact:true}).waitFor();
      await row.getByText('Paid',{exact:true}).waitFor();
      assert.ok((await p.locator('#receiptPanel').textContent()).includes('000987654321'));
      assert.ok(await p.locator('.payment-scroll').evaluate(el=>el.getBoundingClientRect().width<=innerWidth+2));
      await m.reload();
      await m.waitForFunction(()=>document.getElementById('finePaid')?.textContent==='₹30');
      assert.equal(await m.locator('#fineOutstanding').textContent(),'₹0');
      await m.getByRole('button',{name:'View receipt'}).click();
      await m.getByRole('heading',{name:'Offline fine payment receipt'}).waitFor();
      const saved=await BorrowRecord.findById(record._id);
      assert.ok((await m.locator('#receiptPanel').textContent()).includes(saved.payment.receiptId));
      await m.evaluate(()=>{window.print=()=>{window.printInvoked=true;};});
      await m.getByRole('button',{name:'Print receipt'}).click();
      assert.equal(await m.evaluate(()=>window.printInvoked),true);
      assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
      assert.equal(saved.fine,30);
    }finally{await m.close();await p.close();}
  });
  await t.test('server paginated catalog and management search on mobile',async()=>{
    const prefix='Paged Browser '+suffix;
    const entries=await Book.insertMany(Array.from({length:15},(_,i)=>({title:prefix+' '+String(i).padStart(2,'0'),author:'Page Author',edition:2,branch:i<13?'CSE':'EE',publish_year:2025,isbn_no:'paged'+suffix+'-'+i,totalCopies:2,availableCopies:i===14?0:2})));
    const account=await User.create({fullName:'Browser Pagination Member',username:'paged'+suffix,email:'paged'+suffix+'@example.test',password});
    const m=await login(account,'student_faculty_dashboard.html');
    const p=await login(librarian,'librarian_dashboard.html');
    const a=await login(admin,'admin_dashboard.html');
    try{
      await m.setViewportSize({width:390,height:844});
      await m.goto(base+'/book_search.html?q='+encodeURIComponent(prefix));
      await m.getByText('Page 1 of 2 · 15 results',{exact:true}).waitFor();
      assert.equal(await m.locator('#bookContainer .book').count(),12);
      await m.locator('#pageNext').click();
      await m.getByText('Page 2 of 2 · 15 results',{exact:true}).waitFor();
      assert.equal(await m.locator('#bookContainer .book').count(),3);
      assert.equal(await m.locator('#pageNext').isDisabled(),true);
      await m.locator('#pageSort').selectOption('titleDesc');
      await m.getByText('Page 1 of 2 · 15 results',{exact:true}).waitFor();
      assert.match(await m.locator('#bookContainer .book').first().textContent(),/14/);
      await m.locator('#availabilityFilter').selectOption('unavailable');
      await m.getByText('Page 1 of 1 · 1 results',{exact:true}).waitFor();
      await m.locator('#bookSearchInput').fill('no-match-'+suffix);
      await m.getByText('No results',{exact:true}).waitFor();
      assert.ok(await m.locator('#pager').evaluate(el=>el.getBoundingClientRect().width<=innerWidth+2));
      await p.goto(base+'/manage_book.html');
      await p.locator('.search-input').fill(prefix);
      await p.getByText('Page 1 of 2 · 15 results',{exact:true}).waitFor();
      await p.locator('#pageNext').click();
      await p.getByText('Page 2 of 2 · 15 results',{exact:true}).waitFor();
      await p.locator('#booksTableBody tr').first().getByRole('link',{name:'Edit'}).click();
      await p.waitForFunction(()=>document.getElementById('bookTitle')?.value.startsWith('Paged Browser'));
      await a.goto(base+'/manage_users.html');
      await a.locator('#searchUsersInput').fill('Browser Payment Member');
      await a.getByText('Page 1 of 1 · 1 results',{exact:true}).waitFor();
      await a.locator('#userTable').getByText('Browser Payment Member',{exact:true}).waitFor();
      await a.locator('#accountFilter').selectOption('inactive');
      await a.getByText('No results',{exact:true}).waitFor();
    }finally{await m.close();await p.close();await a.close();await Book.deleteMany({_id:{$in:entries.map(b=>b._id)}});}
  });
  await t.test('all 34 pages: responsive layout, landmarks and accessible form names',async()=>{
    const account=await User.create({fullName:'Accessibility Member',username:'a11y'+suffix,email:'a11y'+suffix+'@example.test',password});
    const pub=await browser.newPage(),m=await login(account,'student_faculty_dashboard.html'),l=await login(librarian,'librarian_dashboard.html'),a=await login(admin,'admin_dashboard.html');
    pub.on('pageerror',e=>pageErrors.push(e.message));
    const groups=[
      [pub,['index','about_us','contact-us','help','login','register','forgot-password','reset-password']],
      [m,['profile','book_search','getDueSoonBooks','getIssued_books','my_notifications','my_requests','overdueBooks','stu_fine','student_faculty_dashboard']],
      [l,['add_book','manage_book','remove_book','update_books','all_overdueBooks','borrow_records','counter_circulation','issue_requests','manage_requests','return_requests','verify_transactions','fine_payments','librarian_dashboard','reports']],
      [a,['add_user','admin_dashboard','manage_users']]
    ];
    let visited=0;
    const issues=[];
    try{
      for(const [view,names] of groups){
        for(const name of names){
          await view.goto(base+'/'+name+'.html',{waitUntil:'domcontentloaded'});
          await view.waitForLoadState('networkidle');
          visited++;
          const structure=await view.evaluate(()=>{
            const controls=[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(el=>el.getClientRects().length);
            return {main:document.querySelectorAll('main#mainContent').length,heading:!!document.querySelector('h1'),skip:!!document.querySelector('a.skip-link[href="#mainContent"]'),unlabelled:controls.filter(el=>!el.labels?.length&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby')).map(el=>el.id||el.outerHTML.slice(0,80)),missingAlt:[...document.images].filter(el=>!el.hasAttribute('alt')).map(el=>el.getAttribute('src'))};
          });
          if(structure.main!==1||!structure.heading||!structure.skip||structure.unlabelled.length||structure.missingAlt.length)issues.push(name+': '+JSON.stringify(structure));
          for(const width of [1280,768,390]){
            await view.setViewportSize({width,height:900});
            const layout=await view.evaluate(()=>({width:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
            if(layout.doc>width+2||layout.body>width+2)issues.push(name+' '+width+': '+JSON.stringify(layout));
          }
        }
      }
      assert.equal(visited,34);
      await pub.goto(base+'/login.html');
      await pub.keyboard.press('Tab');
      assert.equal(await pub.evaluate(()=>document.activeElement?.className),'skip-link');
      const focus=await pub.locator('.skip-link').evaluate(el=>getComputedStyle(el).outlineStyle);
      assert.equal(focus,'solid');
      await pub.keyboard.press('Enter');
      assert.equal(await pub.evaluate(()=>document.activeElement?.id),'mainContent');
      await Notification.create({user:account._id,message:'Keyboard access notice'});
      await m.goto(base+'/my_notifications.html');
      const notice=m.getByRole('button',{name:/Mark notification as read: Keyboard access notice/});
      await notice.focus();
      const read=m.waitForResponse(r=>r.url().includes('/api/notification/')&&r.request().method()==='PATCH');
      await m.keyboard.press('Enter');assert.equal((await read).status(),200);
      await m.getByRole('button',{name:/Keyboard access notice/}).waitFor();
      assert.ok(await Notification.exists({user:account._id,message:'Keyboard access notice',read:true}));
      console.log('Responsive/accessibility audit: '+visited+' pages, three viewport widths; issues '+JSON.stringify(issues));
      assert.deepEqual(issues,[]);
    }finally{await Promise.all([pub,m,l,a].map(view=>view.close()));}
  });
  assert.deepEqual(pageErrors,[],'uncaught browser errors');
});
